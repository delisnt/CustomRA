import ToastSettingsForm from "../components/ToastSettingsForm/ToastSettingsForm";

function SettingsPage() {
  return (
    <div className="flex flex-col gap-8 p-8">
      <section>
        <h2 className="font-bold text-2xl mb-3">Aspetto Toast</h2>
        <ToastSettingsForm />
      </section>
    </div>
  );
}

export default SettingsPage;
