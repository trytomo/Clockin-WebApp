import { Logo } from "@/components/logo";
import { PasswordForm } from "@/components/password-form";

export default function UpdatePasswordPage() {
  return <main className="setup-page"><div className="setup-card narrow"><Logo /><span className="eyebrow">Account setup</span><h1>Create your password</h1><p>Choose a unique password. Do not reuse a password from another service.</p><PasswordForm /></div></main>;
}
