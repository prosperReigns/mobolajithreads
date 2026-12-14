import Link from "next/link";
export const metadata={title:"Customer Login"};
export default function LoginPage(){return <><section className="page-hero"><p className="eyebrow">Welcome back</p><h1>Sign in to your account</h1><p>Access your orders, tailoring requests, saved measurements and payment history.</p></section><section className="content-section container"><div className="product-empty"><p>Customer authentication is part of the next implementation stage.</p><Link className="button" href="/account/register">Create an account</Link></div></section></>}
