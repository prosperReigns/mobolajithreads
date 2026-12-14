import { AuthForm } from "@/components/auth/auth-form";
export const metadata = { title: "Create an Account" };
export default function RegisterPage() {
  return <><section className="page-hero"><p className="eyebrow">Join Mobolaji Threads</p><h1>Create your account</h1><p>Create an account to check out, track orders and manage your tailoring requests.</p></section><section className="content-section container"><AuthForm mode="register" /></section></>;
}
