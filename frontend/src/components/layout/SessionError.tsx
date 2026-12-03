export default function SessionError() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-neutral-50 px-4">
      <div role="alert" className="max-w-md rounded-lg border border-neutral-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold">Unable to restore your session</h1>
        <p className="mt-2 text-sm text-neutral-600">Please check your connection and try again.</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded bg-neutral-900 px-4 py-2 text-white">
          Try again
        </button>
      </div>
    </main>
  );
}
