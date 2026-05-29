import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/Card";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { cn } from "@/lib/utils";
import { ScanLine, Package, Search, ArrowLeft, Loader2 } from "lucide-react";

const API = import.meta.env.VITE_API_URL + "/api";

type Document = {
  id: string; filename: string; doc_type: string; status: string;
  extracted: Record<string, string>;
  detections: { label: string; confidence: number }[];
  verification: { verified: boolean; notes: string };
  created_at: string;
};

export default function Documents() {
  const [docs, setDocs] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "waybill" | "delivery">("all");

  useEffect(() => {
    fetch(`${API}/documents`).then(r => r.json()).then(d => setDocs(d.documents || [])).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const filtered = docs.filter(d => filter === "all" || d.doc_type === filter)
    .filter(d => !search || d.filename.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="min-h-screen p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/"><Button variant="ghost" size="icon"><ArrowLeft className="w-4 h-4" /></Button></Link>
        <img src="/logo.png" alt="MHG Couriers" className="h-8 w-auto" />
        <div className="flex-1">
          <div className="eyebrow">MHG Couriers</div>
          <h1 className="text-xl font-bold tracking-tight">Documents</h1>
        </div>
        <Link to="/upload"><Button variant="accent" size="sm" className="gap-2">Upload</Button></Link>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)}
            className="w-full h-9 pl-9 pr-4 rounded-xl border border-glass-border/70 bg-card/60 backdrop-blur text-sm focus:outline-none focus:ring-2 focus:ring-ring transition" />
        </div>
        <div className="flex gap-1">
          {(["all","waybill","delivery"] as const).map(f => (
            <Button key={f} variant={filter === f ? "default" : "ghost"} size="sm" onClick={() => setFilter(f)} className="capitalize text-xs">{f}</Button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
      ) : filtered.length === 0 ? (
        <Card className="p-12 text-center"><p className="text-sm text-muted-foreground">No documents found</p></Card>
      ) : (
        <div className="grid gap-3">
          {filtered.map(doc => (
            <Link key={doc.id} to={`/documents/${doc.id}`}>
              <Card className="p-4 hover:shadow-lg transition-all hover:-translate-y-0.5">
                <div className="flex items-center gap-4">
                  <div className={cn("w-10 h-10 rounded-xl grid place-items-center shrink-0",
                    doc.doc_type === "waybill" ? "bg-purple-500/10" : "bg-green-500/10")}>
                    {doc.doc_type === "waybill" ? <ScanLine className="w-4 h-4 text-purple-500" /> : <Package className="w-4 h-4 text-green-500" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{doc.filename}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 capitalize">{doc.doc_type} · {new Date(doc.created_at).toLocaleString()}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {doc.verification?.verified
                      ? <Badge variant="success" className="text-[10px]">Verified</Badge>
                      : <Badge variant="outline" className="text-[10px]">Review</Badge>
                    }
                    {doc.detections?.length > 0 && <Badge variant="secondary" className="text-[10px]">{doc.detections.length} objects</Badge>}
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
