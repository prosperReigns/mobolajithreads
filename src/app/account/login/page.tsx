import { AuthForm } from "@/components/auth/auth-form";
export const metadata = { title: "Customer Login" };
export default function LoginPage() {
  return <><section className="page-hero"><p className="eyebrow">Welcome back</p><h1>Sign in to your account</h1><p>Access your orders, tailoring requests, saved measurements and payment history.</p></section><section className="content-section container"><AuthForm mode="login" /></section></>;
}
