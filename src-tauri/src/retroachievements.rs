//! Client e endpoint delle API RetroAchievements.

use crate::state::{Achievement, Completion, MissingAchievement, UserStats};
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use std::sync::OnceLock;
use std::time::{Duration, Instant};
use tokio::sync::Mutex;

#[derive(Serialize, Deserialize, Clone)]
struct UserProgressResponse {
    #[serde(rename = "Title")]
    title: String,
    #[serde(rename = "ImageIcon")]
    image_icon: String,
    #[serde(rename = "NumAchievements")]
    num_achievements: u32,
    #[serde(rename = "NumAwardedToUser")]
    num_awarded_to_user: u32,
    /// Gli obiettivi del gioco, con le date di sblocco dell'utente. Senza
    /// obiettivi l'API manda un array vuoto invece di una mappa.
    #[serde(
        rename = "Achievements",
        default,
        deserialize_with = "achievements_or_empty"
    )]
    achievements: Vec<GameAchievementRaw>,
}

#[derive(Serialize, Deserialize, Clone)]
struct GameAchievementRaw {
    #[serde(rename = "ID")]
    id: i32,
    #[serde(rename = "Title", default)]
    title: String,
    #[serde(rename = "Description", default)]
    description: String,
    #[serde(rename = "Points", default)]
    points: i32,
    #[serde(rename = "BadgeName", default)]
    badge: Option<String>,
    #[serde(rename = "DisplayOrder", default)]
    display_order: i32,
    #[serde(rename = "DateEarned", default)]
    date_earned: Option<String>,
    #[serde(rename = "DateEarnedHardcore", default)]
    date_earned_hardcore: Option<String>,
}

/// `Achievements` è una mappa id → obiettivo, ma per un gioco senza obiettivi
/// l'API risponde `[]`: entrambe le forme diventano un vettore.
fn achievements_or_empty<'de, D>(deserializer: D) -> Result<Vec<GameAchievementRaw>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let value = serde_json::Value::deserialize(deserializer)?;
    match value {
        serde_json::Value::Object(map) => map
            .into_values()
            .map(|item| serde_json::from_value(item).map_err(serde::de::Error::custom))
            .collect(),
        _ => Ok(Vec::new()),
    }
}

/// Progresso dell'utente su un gioco, con gli obiettivi ancora da sbloccare.
pub(crate) struct GameProgress {
    pub title: String,
    pub icon: String,
    pub unlocked: u32,
    pub total: u32,
    pub missing: Vec<MissingAchievement>,
}

/// Obiettivi senza sblocco (né normale né hardcore), nell'ordine del gioco.
fn missing_achievements(items: Vec<GameAchievementRaw>) -> Vec<MissingAchievement> {
    let mut missing: Vec<GameAchievementRaw> = items
        .into_iter()
        .filter(|item| item.date_earned.is_none() && item.date_earned_hardcore.is_none())
        .collect();
    missing.sort_by_key(|item| (item.display_order, item.id));
    missing
        .into_iter()
        .map(|item| MissingAchievement {
            id: item.id,
            title: item.title,
            description: item.description,
            points: item.points,
            badge: badge_url(item.badge).unwrap_or_default(),
        })
        .collect()
}

#[derive(Serialize, Deserialize, Clone)]
struct AchievementClean {
    #[serde(rename = "ID")]
    id: i32,
    #[serde(rename = "Title")]
    title: String,
    #[serde(rename = "Description")]
    description: String,
    #[serde(rename = "Type")]
    r#type: Option<String>,
    #[serde(rename = "Points")]
    points: i32,
    #[serde(rename = "BadgeName")]
    badge: Option<String>,
}

#[derive(Serialize, Deserialize, Clone)]
struct RAUnlockResponse {
    #[serde(rename = "Achievement")]
    achievement: AchievementClean,
}

#[derive(Serialize, Deserialize, Clone)]
struct UserSummaryResponse {
    #[serde(rename = "User", default)]
    user: String,
    #[serde(rename = "UserPic", default)]
    user_pic: String,
    #[serde(rename = "TotalPoints", default)]
    total_points: i64,
    #[serde(rename = "TotalTruePoints", default)]
    true_points: i64,
    #[serde(rename = "Rank", default)]
    rank: Option<u32>,
    #[serde(rename = "TotalRanked", default)]
    total_ranked: Option<u32>,
}

#[derive(Serialize, Deserialize, Clone)]
struct UserAwardsResponse {
    #[serde(rename = "MasteryAwardsCount", default)]
    mastery_awards: u32,
    #[serde(rename = "CompletionAwardsCount", default)]
    completion_awards: u32,
    #[serde(rename = "BeatenHardcoreAwardsCount", default)]
    beaten_hardcore_awards: u32,
    #[serde(rename = "BeatenSoftcoreAwardsCount", default)]
    beaten_softcore_awards: u32,
    #[serde(rename = "VisibleUserAwards", default)]
    visible_awards: Vec<Award>,
}

#[derive(Serialize, Deserialize, Clone)]
struct Award {
    #[serde(rename = "AwardType", default)]
    award_type: String,
    #[serde(rename = "AwardedAt", default)]
    awarded_at: String,
    #[serde(rename = "Title", default)]
    title: String,
    #[serde(rename = "ConsoleName", default)]
    console_name: String,
    #[serde(rename = "ImageIcon", default)]
    image_icon: String,
}

#[derive(Serialize, Deserialize, Clone)]
struct CompletionProgressResponse {
    #[serde(rename = "Total", default)]
    total: u32,
}

/// Quanti completamenti recenti mostra la Dashboard.
const RECENT_COMPLETIONS_LIMIT: usize = 5;

/// Client HTTP condiviso: il timeout evita che una rete lenta blocchi il thread
/// del watcher dentro `block_on` (e quindi la lettura del log).
fn http_client() -> &'static reqwest::Client {
    static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
    CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .timeout(Duration::from_secs(10))
            .user_agent(concat!("RAbuddy/", env!("CARGO_PKG_VERSION")))
            .build()
            .unwrap_or_else(|_| reqwest::Client::new())
    })
}

/// RetroAchievements chiede di non superare circa una richiesta al secondo.
const MIN_REQUEST_INTERVAL: Duration = Duration::from_millis(1000);
static LAST_REQUEST: OnceLock<Mutex<Option<Instant>>> = OnceLock::new();

/// Serializza le richieste: watcher e verifica credenziali possono chiamare le
/// API quasi nello stesso momento, ma il server ne vuole una alla volta.
async fn throttle() {
    let last = LAST_REQUEST.get_or_init(|| Mutex::new(None));
    let mut last = last.lock().await;
    if let Some(previous) = *last {
        let elapsed = previous.elapsed();
        if elapsed < MIN_REQUEST_INTERVAL {
            tokio::time::sleep(MIN_REQUEST_INTERVAL - elapsed).await;
        }
    }
    *last = Some(Instant::now());
}

/// Messaggio per un errore di trasporto. `reqwest` allega l'URL completo, che
/// qui contiene la API key in `y=...`: `without_url` lo toglie prima che
/// finisca nei log e nei messaggi mostrati dalla Dashboard.
fn transport_error(error: reqwest::Error) -> String {
    format!(
        "Richiesta a RetroAchievements fallita: {}",
        error.without_url()
    )
}

/// GET + deserializzazione, con gli errori delle API RetroAchievements gestiti
/// esplicitamente (status HTTP e `{"Success": false, "Error": "..."}`).
async fn get_json<T: DeserializeOwned>(url: &str) -> Result<T, String> {
    throttle().await;

    let response = http_client()
        .get(url)
        .send()
        .await
        .map_err(transport_error)?;

    let status = response.status();
    let body = response
        .text()
        .await
        .map_err(|e| format!("Risposta non leggibile: {}", e))?;

    let json: serde_json::Value = serde_json::from_str(&body).map_err(|_| {
        format!(
            "RetroAchievements ha risposto HTTP {} con contenuto non JSON",
            status.as_u16()
        )
    })?;

    if json.get("Success").and_then(|value| value.as_bool()) == Some(false) {
        let message = json
            .get("Error")
            .and_then(|value| value.as_str())
            .unwrap_or("errore sconosciuto");
        return Err(format!("RetroAchievements: {}", message));
    }

    if !status.is_success() {
        return Err(format!(
            "RetroAchievements ha risposto HTTP {}",
            status.as_u16()
        ));
    }

    serde_json::from_value(json).map_err(|e| format!("Risposta inattesa: {}", e))
}

pub(crate) async fn get_game_progress(
    game_id: u32,
    api_key: &str,
    user: &str,
) -> Result<GameProgress, String> {
    let url = format!(
        "https://retroachievements.org/API/API_GetGameInfoAndUserProgress.php?z={}&y={}&u={}&g={}",
        user, api_key, user, game_id
    );
    let data: UserProgressResponse = get_json(&url).await?;

    let icon_url = format!("https://media.retroachievements.org{}", data.image_icon);

    Ok(GameProgress {
        title: data.title,
        icon: icon_url,
        unlocked: data.num_awarded_to_user,
        total: data.num_achievements,
        missing: missing_achievements(data.achievements),
    })
}

/// `BadgeName` dell'API RA è solo il nome del file (es. "00083"): va
/// trasformato nell'URL completo, altrimenti il frontend mostra un'immagine rotta.
fn badge_url(badge: Option<String>) -> Option<String> {
    badge
        .filter(|name| !name.trim().is_empty())
        .map(|name| format!("https://media.retroachievements.org/Badge/{}.png", name))
}

pub(crate) async fn get_achievement(
    id: u32,
    api_key: &str,
    user: &str,
) -> Result<Achievement, String> {
    let url = format!(
        "https://retroachievements.org/API/API_GetAchievementUnlocks.php?z={}&y={}&a={}&c=1",
        user, api_key, id
    );
    let full_data: RAUnlockResponse = get_json(&url).await?;

    Ok(Achievement {
        id: full_data.achievement.id,
        title: full_data.achievement.title,
        description: full_data.achievement.description,
        r#type: full_data.achievement.r#type,
        points: full_data.achievement.points,
        badge: badge_url(full_data.achievement.badge),
        game_title: String::new(),
    })
}

/// Verifica una coppia username/API key interrogando il profilo utente.
/// `get_json` traduce in errore sia lo status HTTP sia `Success: false`.
pub(crate) async fn verify_credentials(api_key: &str, user: &str) -> Result<(), String> {
    let url = format!(
        "https://retroachievements.org/API/API_GetUserProfile.php?z={}&y={}&u={}",
        user, api_key, user
    );
    let _: serde_json::Value = get_json(&url).await?;
    Ok(())
}

/// Compone le statistiche della Dashboard da tre risposte API già lette.
fn build_user_stats(
    summary: UserSummaryResponse,
    awards: UserAwardsResponse,
    completion: CompletionProgressResponse,
) -> UserStats {
    let games_completed = awards.mastery_awards + awards.completion_awards;
    let games_beaten = awards.beaten_hardcore_awards + awards.beaten_softcore_awards;

    let mut recent_completions: Vec<Completion> = awards
        .visible_awards
        .into_iter()
        .filter(|award| award.award_type == "Mastery/Completion" && !award.title.is_empty())
        .map(|award| Completion {
            title: award.title,
            icon: if award.image_icon.is_empty() {
                String::new()
            } else {
                format!("https://media.retroachievements.org{}", award.image_icon)
            },
            console_name: award.console_name,
            awarded_at: award.awarded_at,
        })
        .collect();

    // Gli award arrivano in ordine di visualizzazione, non di data.
    recent_completions.sort_by(|a, b| b.awarded_at.cmp(&a.awarded_at));
    recent_completions.truncate(RECENT_COMPLETIONS_LIMIT);

    UserStats {
        username: summary.user,
        avatar: if summary.user_pic.is_empty() {
            String::new()
        } else {
            format!("https://retroachievements.org{}", summary.user_pic)
        },
        fetched_at: 0,
        total_points: summary.total_points,
        true_points: summary.true_points,
        rank: summary.rank,
        total_ranked: summary.total_ranked,
        games_played: completion.total,
        games_completed,
        games_beaten,
        recent_completions,
    }
}

/// Legge riepilogo, premi e progressi: tre richieste che `get_json` serializza
/// con almeno un secondo di distanza, come chiede RetroAchievements.
pub(crate) async fn get_user_stats(api_key: &str, user: &str) -> Result<UserStats, String> {
    // Il profilo non espone il rank: il riepilogo sì. Chiediamo zero giochi e
    // zero achievement recenti per non scaricare dati che non usiamo.
    let summary: UserSummaryResponse = get_json(&format!(
        "https://retroachievements.org/API/API_GetUserSummary.php?z={}&y={}&u={}&g=0&a=0",
        user, api_key, user
    ))
    .await?;

    let awards: UserAwardsResponse = get_json(&format!(
        "https://retroachievements.org/API/API_GetUserAwards.php?z={}&y={}&u={}",
        user, api_key, user
    ))
    .await?;

    let completion: CompletionProgressResponse = get_json(&format!(
        "https://retroachievements.org/API/API_GetUserCompletionProgress.php?z={}&y={}&u={}&c=1",
        user, api_key, user
    ))
    .await?;

    Ok(build_user_stats(summary, awards, completion))
}

#[cfg(test)]
mod stats_tests {
    use super::*;
    use serde_json::{from_value, json};

    fn summary() -> UserSummaryResponse {
        from_value(json!({
            "User": "danie",
            "UserPic": "/UserPic/danie.png",
            "TotalPoints": 1234,
            "TotalTruePoints": 5678,
            "Rank": 4616,
            "TotalRanked": 45654
        }))
        .unwrap()
    }

    #[test]
    fn compone_rank_completati_e_ultimi_completamenti() {
        let awards: UserAwardsResponse = from_value(json!({
            "MasteryAwardsCount": 23,
            "CompletionAwardsCount": 2,
            "BeatenHardcoreAwardsCount": 40,
            "BeatenSoftcoreAwardsCount": 1,
            "VisibleUserAwards": [
                {
                    "AwardType": "Mastery/Completion",
                    "AwardedAt": "2026-01-02T00:00:00+00:00",
                    "Title": "Chrono Trigger",
                    "ConsoleName": "SNES",
                    "ImageIcon": "/Images/1.png"
                },
                {
                    "AwardType": "Game Beaten",
                    "AwardedAt": "2026-02-01T00:00:00+00:00",
                    "Title": "Sonic",
                    "ConsoleName": "Mega Drive",
                    "ImageIcon": "/Images/2.png"
                },
                {
                    "AwardType": "Mastery/Completion",
                    "AwardedAt": "2026-03-01T00:00:00+00:00",
                    "Title": "Super Metroid",
                    "ConsoleName": "SNES",
                    "ImageIcon": "/Images/3.png"
                }
            ]
        }))
        .unwrap();

        let completion: CompletionProgressResponse = from_value(json!({ "Total": 187 })).unwrap();

        let stats = build_user_stats(summary(), awards, completion);

        assert_eq!(stats.username, "danie");
        assert_eq!(
            stats.avatar,
            "https://retroachievements.org/UserPic/danie.png"
        );
        assert_eq!(stats.total_points, 1234);
        assert_eq!(stats.true_points, 5678);
        assert_eq!(stats.rank, Some(4616));
        assert_eq!(stats.total_ranked, Some(45654));
        assert_eq!(stats.games_played, 187);
        assert_eq!(stats.games_completed, 25);
        assert_eq!(stats.games_beaten, 41);

        // Solo i premi di completamento, dal più recente.
        assert_eq!(stats.recent_completions.len(), 2);
        assert_eq!(stats.recent_completions[0].title, "Super Metroid");
        assert_eq!(stats.recent_completions[1].title, "Chrono Trigger");
        assert_eq!(stats.recent_completions[1].console_name, "SNES");
        assert_eq!(
            stats.recent_completions[1].awarded_at,
            "2026-01-02T00:00:00+00:00"
        );
        assert_eq!(
            stats.recent_completions[1].icon,
            "https://media.retroachievements.org/Images/1.png"
        );
    }

    #[test]
    fn tengo_solo_i_cinque_completamenti_piu_recenti() {
        let awards: Vec<serde_json::Value> = (1..=6)
            .map(|id| {
                json!({
                    "AwardType": "Mastery/Completion",
                    "AwardedAt": format!("2026-01-0{}T00:00:00+00:00", id),
                    "Title": format!("Gioco {}", id),
                    "ImageIcon": "/Images/x.png"
                })
            })
            .collect();

        let awards: UserAwardsResponse =
            from_value(json!({ "VisibleUserAwards": awards })).unwrap();
        let stats = build_user_stats(
            summary(),
            awards,
            from_value(json!({ "Total": 6 })).unwrap(),
        );

        assert_eq!(stats.recent_completions.len(), 5);
        assert_eq!(stats.recent_completions[0].title, "Gioco 6");
        assert_eq!(stats.recent_completions[4].title, "Gioco 2");
    }

    #[test]
    fn un_utente_non_classificato_non_ha_rank() {
        let profilo: UserSummaryResponse = from_value(json!({ "User": "nuovo" })).unwrap();
        let awards: UserAwardsResponse = from_value(json!({})).unwrap();

        let stats = build_user_stats(profilo, awards, from_value(json!({ "Total": 0 })).unwrap());

        assert_eq!(stats.rank, None);
        assert_eq!(stats.total_ranked, None);
        assert!(stats.recent_completions.is_empty());
    }
}

#[cfg(test)]
mod game_progress_tests {
    use super::*;

    fn parse(json: &str) -> UserProgressResponse {
        serde_json::from_str(json).unwrap()
    }

    #[test]
    fn tiene_solo_gli_obiettivi_non_sbloccati_in_ordine() {
        let data = parse(
            r#"{"Title":"Sonic","ImageIcon":"/i.png","NumAchievements":4,"NumAwardedToUser":2,
            "Achievements":{
              "10":{"ID":10,"Title":"B","Description":"d","Points":10,"BadgeName":"001","DisplayOrder":2},
              "11":{"ID":11,"Title":"A","Description":"d","Points":5,"BadgeName":"002","DisplayOrder":1},
              "12":{"ID":12,"Title":"Fatto","Description":"d","Points":5,"BadgeName":"003","DisplayOrder":0,"DateEarned":"2026-01-01 10:00:00"},
              "13":{"ID":13,"Title":"Hard","Description":"d","Points":5,"BadgeName":"004","DisplayOrder":3,"DateEarnedHardcore":"2026-01-01 10:00:00"}
            }}"#,
        );

        let missing = missing_achievements(data.achievements);

        let titles: Vec<&str> = missing.iter().map(|m| m.title.as_str()).collect();
        assert_eq!(titles, vec!["A", "B"]);
        assert_eq!(
            missing[0].badge,
            "https://media.retroachievements.org/Badge/002.png"
        );
    }

    #[test]
    fn un_gioco_senza_obiettivi_manda_un_array_vuoto() {
        let data = parse(
            r#"{"Title":"Demo","ImageIcon":"/i.png","NumAchievements":0,"NumAwardedToUser":0,"Achievements":[]}"#,
        );
        assert!(missing_achievements(data.achievements).is_empty());
    }

    #[test]
    fn senza_il_campo_obiettivi_non_si_rompe() {
        let data = parse(
            r#"{"Title":"Demo","ImageIcon":"/i.png","NumAchievements":0,"NumAwardedToUser":0}"#,
        );
        assert!(data.achievements.is_empty());
    }
}

#[cfg(test)]
mod error_tests {
    use super::*;

    #[test]
    fn gli_errori_di_rete_non_espongono_la_api_key() {
        let runtime = tokio::runtime::Runtime::new().unwrap();
        let error = runtime.block_on(async {
            // Porta chiusa: la connessione fallisce subito e `reqwest` allega
            // all'errore l'URL con la chiave, come in una rete assente.
            match http_client()
                .get("http://127.0.0.1:1/API/?z=danie&y=CHIAVE_SEGRETA")
                .send()
                .await
            {
                Ok(_) => panic!("la connessione doveva fallire"),
                Err(error) => error,
            }
        });

        let message = transport_error(error);
        assert!(
            !message.contains("CHIAVE_SEGRETA"),
            "la chiave è finita nel messaggio: {message}"
        );
    }
}
