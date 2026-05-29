import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/Card";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { motion } from "framer-motion";
import {
  FileText, ScanLine, CheckCircle, AlertTriangle,
  Upload, Loader2, BarChart3,
} from "lucide-react";
import { cn } from "@/lib/utils";

const API = import.meta.env.VITE_API_URL + "/api";

type Stats = {
  total: number; waybills: number; deliveries: number;
  verified: number; damaged: number;
  recent: { id: string; filename: string; doc_type: string; status: string; created_at: string }[];
};

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API}/stats`)
      .then(r => r.json())
      .then(setStats).catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const cards = [
    { label: "Total Documents", value: stats?.total ?? 0, icon: FileText, color: "text-blue-500", bg: "bg-blue-500/10" },
    { label: "Waybills", value: stats?.waybills ?? 0, icon: ScanLine, color: "text-purple-500", bg: "bg-purple-500/10" },
    { label: "Verified Deliveries", value: stats?.verified ?? 0, icon: CheckCircle, color: "text-green-500", bg: "bg-green-500/10" },
    { label: "Issues Flagged", value: stats?.damaged ?? 0, icon: AlertTriangle, color: "text-orange-500", bg: "bg-orange-500/10" },
  ];

  return (
    <div className="min-h-screen p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <img src="/logo.png" alt="MHG Couriers" className="h-10 w-auto" />
          <div>
            <div className="eyebrow">MHG Couriers</div>
            <h1 className="text-2xl font-bold tracking-tight mt-1">
              <span className="serif-accent">Paperless</span> Logistics
            </h1>
            <p className="text-sm text-muted-foreground mt-1">AI-powered document processing & delivery verification</p>
          </div>
        </div>
        <Link to="/upload">
          <Button variant="accent" className="gap-2">
            <Upload className="w-4 h-4" /> Upload Document
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {cards.map((s, i) => (
              <motion.div key={s.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
                <Card className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{s.label}</span>
                    <div className={cn("w-8 h-8 rounded-lg grid place-items-center", s.bg)}>
                      <s.icon className={cn("w-4 h-4", s.color)} />
                    </div>
                  </div>
                  <div className="text-2xl font-bold tracking-tight">{s.value}</div>
                </Card>
              </motion.div>
            ))}
          </div>

          <Card>
            <div className="flex items-center justify-between pb-3 border-b border-glass-border/60 mb-3">
              <h2 className="text-sm font-semibold">Recent Documents</h2>
              <Link to="/documents"><Button variant="ghost" size="sm" className="text-xs">View All</Button></Link>
            </div>
            <div className="space-y-2">
              {stats?.recent?.length ? stats.recent.map(doc => (
                <Link key={doc.id} to={`/documents/${doc.id}`}
                  className="flex items-center justify-between p-2 rounded-xl hover:bg-muted/50 transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={cn(
                      "w-8 h-8 rounded-lg grid place-items-center shrink-0",
                      doc.doc_type === "waybill" ? "bg-purple-500/10" : "bg-green-500/10"
                    )}>
                      {doc.doc_type === "waybill"
                        ? <ScanLine className="w-4 h-4 text-purple-500" />
                        : <FileText className="w-4 h-4 text-green-500" />
                      }
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{doc.filename}</p>
                      <p className="text-xs text-muted-foreground">{doc.doc_type} · {new Date(doc.created_at).toLocaleString()}</p>
                    </div>
                  </div>
                  <span className={cn(
                    "text-[10px] font-medium px-2 py-0.5 rounded-full",
                    doc.status === "completed" ? "bg-green-500/10 text-green-600" : "bg-muted text-muted-foreground"
                  )}>{doc.status}</span>
                </Link>
              )) : (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  <BarChart3 className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  No documents yet. Upload your first waybill or delivery photo.
                </div>
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
