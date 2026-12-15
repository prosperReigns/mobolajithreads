import { AuthForm } from "@/components/auth/auth-form";
export const metadata = { title: "Administrator Login" };
export default function AdminLoginPage() {
  return <><section className="page-hero"><p className="eyebrow">Store management</p><h1>Administrator sign in</h1><p>Authorised Mobolaji Threads administrator access only.</p></section><section className="content-section container"><AuthForm mode="admin" /></section></>;
}
