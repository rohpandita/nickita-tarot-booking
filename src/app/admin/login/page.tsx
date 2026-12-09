import { LoginForm } from "./login-form";

export const metadata = { title: "Admin login" };

export default async function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  const { error } = await searchParams;
  return (
    <main className="min-h-screen bg-stone-50 px-4 py-20 text-stone-900"><div className="mx-auto max-w-sm">
      <div className="rounded-2xl bg-white p-8 ring-1 ring-stone-200">
        <h1 className="text-xl font-semibold">Admin login</h1>
        {error === "not_admin" && (
          <p className="mt-3 text-sm text-red-600">This account doesn&apos;t have admin access.</p>
        )}
        <LoginForm />
      </div>
      </div>
    </main>
  );
}
