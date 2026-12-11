import ToastSettingsForm from "../components/ToastSettingsForm/ToastSettingsForm";
import EmulatorSettingsForm from "../components/EmulatorSettingsForm/EmulatorSettingsForm";
import CredentialsForm from "../components/CredentialsForm/CredentialsForm";
import StartupSettings from "../components/StartupSettings/StartupSettings";
import LogSettings from "../components/LogSettings/LogSettings";
import PanelSettings from "../components/PanelSettings/PanelSettings";
import ThemeSettings from "../components/ThemeSettings/ThemeSettings";
import SettingsSection from "../components/SettingsSection/SettingsSection";

function SettingsPage() {
  return (
    <div className="flex flex-col gap-8">
      <SettingsSection
        title="Credenziali RetroAchievements"
        description="Servono per recuperare titolo, descrizione e badge degli achievement."
      >
        <CredentialsForm />
      </SettingsSection>

      <SettingsSection
        title="Aspetto dei toast"
        description="Stile, colori, posizione e durata delle notifiche sopra il gioco."
      >
        <ToastSettingsForm />
      </SettingsSection>

      <SettingsSection
        title="Tema"
        description="Gli schemi di RetroAchievements: scuro, nero o chiaro. Si applica subito."
      >
        <ThemeSettings />
      </SettingsSection>

      <SettingsSection
        title="Emulatori"
        description="Un watcher per ogni log configurato; il salvataggio li riavvia subito."
      >
        <EmulatorSettingsForm />
      </SettingsSection>

      <SettingsSection
        title="Avvio"
        description="Come si comporta RAbuddy quando accendi il PC."
      >
        <StartupSettings />
      </SettingsSection>

      <SettingsSection
        title="Pannello di gioco"
        description="La schermata che si apre sopra l'emulatore con una combinazione di tasti."
      >
        <PanelSettings />
      </SettingsSection>

      <SettingsSection
        title="Diagnostica"
        description="Log del backend e cartella dati dell'app."
      >
        <LogSettings />
      </SettingsSection>
    </div>
  );
}

export default SettingsPage;
