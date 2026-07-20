import { CheckCircle2, Database, Rocket, Settings2 } from "lucide-react";
import { Logo } from "@/components/logo";

export default function SetupPage() {
  return (
    <main className="setup-page"><div className="setup-card"><Logo /><span className="eyebrow">One-time setup</span><h1>Connect Tempo to Supabase</h1><p>The product is built. Complete these steps to activate secure login and attendance storage.</p><ol className="setup-steps"><li><Database /><div><strong>Create a Supabase project</strong><span>Run <code>supabase/migrations/001_initial.sql</code> in the SQL editor.</span></div></li><li><Settings2 /><div><strong>Add environment values</strong><span>Copy the four values from <code>.env.example</code> into <code>.env.local</code>.</span></div></li><li><CheckCircle2 /><div><strong>Promote the first administrator</strong><span>Follow the bootstrap command in the README after creating the first user.</span></div></li><li><Rocket /><div><strong>Deploy to Vercel</strong><span>Add the same environment values and deploy the repository.</span></div></li></ol></div></main>
  );
}

