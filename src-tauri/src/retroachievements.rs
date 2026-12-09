//! Client e endpoint delle API RetroAchievements.

use crate::state::Achievement;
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

/// Client HTTP condiviso: il timeout evita che una rete lenta blocchi il thread
/// del watcher dentro `block_on` (e quindi la lettura del log).
fn http_client() -> &'static reqwest::Client {
    static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
    CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .timeout(Duration::from_secs(10))
            .user_agent(concat!("customRA/", env!("CARGO_PKG_VERSION")))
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

/// GET + deserializzazione, con gli errori delle API RetroAchievements gestiti
/// esplicitamente (status HTTP e `{"Success": false, "Error": "..."}`).
async fn get_json<T: DeserializeOwned>(url: &str) -> Result<T, String> {
    throttle().await;

    let response = http_client()
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Richiesta a RetroAchievements fallita: {}", e))?;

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
) -> Result<(String, String, u32, u32), String> {
    let url = format!(
        "https://retroachievements.org/API/API_GetGameInfoAndUserProgress.php?z={}&y={}&u={}&g={}",
        user, api_key, user, game_id
    );
    let data: UserProgressResponse = get_json(&url).await?;

    let icon_url = format!("https://media.retroachievements.org{}", data.image_icon);

    Ok((
        data.title,
        icon_url,
        data.num_awarded_to_user,
        data.num_achievements,
    ))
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
