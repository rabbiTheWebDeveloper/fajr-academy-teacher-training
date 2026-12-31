import AuthSky from "./_component/AuthSky";

/** Shared shell for /login, /forgot-password and /reset-password: the dawn sky beside the form. */
export default function AuthLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink antialiased lg:flex-row">
      <AuthSky />
      <main className="flex flex-1 justify-center px-5 pb-12 pt-8 sm:px-8 lg:items-center lg:py-12">
        <div className="w-full max-w-[420px]">{children}</div>
      </main>
    </div>
  );
}
