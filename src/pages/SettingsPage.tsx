import ToastSettingsForm from "../components/ToastSettingsForm/ToastSettingsForm";
import EmulatorSettingsForm from "../components/EmulatorSettingsForm/EmulatorSettingsForm";
import CredentialsForm from "../components/CredentialsForm/CredentialsForm";
import StartupSettings from "../components/StartupSettings/StartupSettings";

function SettingsPage() {
  return (
    <div className="flex flex-col gap-8 p-8">
      <section>
        <h2 className="font-bold text-2xl mb-3">
          Credenziali RetroAchievements
        </h2>
        <CredentialsForm />
      </section>
      <section>
        <h2 className="font-bold text-2xl mb-3">Aspetto Toast</h2>
        <ToastSettingsForm />
      </section>
      <section>
        <h2 className="font-bold text-2xl mb-3">Emulatori</h2>
        <EmulatorSettingsForm />
      </section>
      <section>
        <h2 className="font-bold text-2xl mb-3">Avvio</h2>
        <StartupSettings />
      </section>
    </div>
  );
}

export default SettingsPage;
