import Link from "next/link";
export const metadata={title:"Create an Account"};
export default function RegisterPage(){return <><section className="page-hero"><p className="eyebrow">Join Mobolaji Threads</p><h1>Create your account</h1><p>Create an account to check out, track orders and manage your tailoring requests.</p></section><section className="content-section container"><div className="product-empty"><p>Customer registration is part of the next implementation stage.</p><Link className="button" href="/account/login">Sign in</Link></div></section></>}
