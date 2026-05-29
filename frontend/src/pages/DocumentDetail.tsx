import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Card } from "@/components/Card";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { cn } from "@/lib/utils";
import {
  ArrowLeft, ScanLine, Package, Loader2, CheckCircle2, AlertCircle,
  Clock, FileText, Camera,
} from "lucide-react";

const API = import.meta.env.VITE_API_URL + "/api";

type Document = {
  id: string; filename: string; doc_type: string; status: string;
  extracted: Record<string, string>;
  detections: { label: string; confidence: number; bbox: number[] }[];
  verification: { verified: boolean; damage_detected: boolean; notes: string; recipient_present?: boolean; objects_found?: string[] };
  annotated_path: string; created_at: string; processed_at: string | null;
};

export default function DocumentDetail() {
  const { id } = useParams<{ id: string }>();
  const [doc, setDoc] = useState<Document | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    fetch(`${API}/documents/${id}`).then(r => r.json()).then(setDoc).catch(() => {}).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  if (!doc) return (
    <div className="min-h-screen p-8 max-w-3xl mx-auto text-center">
      <p className="text-sm text-muted-foreground">Document not found</p>
      <Link to="/documents"><Button variant="ghost" size="sm" className="mt-3">Back</Button></Link>
    </div>
  );

  const isWaybill = doc.doc_type === "waybill";

  return (
    <div className="min-h-screen p-4 sm:p-6 lg:p-8 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/documents"><Button variant="ghost" size="icon"><ArrowLeft className="w-4 h-4" /></Button></Link>
        <img src="/logo.png" alt="MHG Couriers" className="h-8 w-auto" />
        <div className="flex-1 min-w-0">
          <div className="eyebrow">MHG Couriers</div>
          <h1 className="text-xl font-bold tracking-tight truncate">{doc.filename}</h1>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <Badge variant="outline" className="capitalize gap-1.5">
          {isWaybill ? <ScanLine className="w-3 h-3 text-purple-500" /> : <Package className="w-3 h-3 text-green-500" />}
          {doc.doc_type}
        </Badge>
        <Badge variant="outline" className="gap-1.5"><Clock className="w-3 h-3" />{new Date(doc.created_at).toLocaleString()}</Badge>
        <Badge variant={doc.status === "completed" ? "success" : "outline"}>{doc.status}</Badge>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-2"><FileText className="w-4 h-4 text-muted-foreground" /> Extracted Data</h2>
            {doc.verification.verified
              ? <Badge variant="success" className="text-[10px] gap-1"><CheckCircle2 className="w-3 h-3" /> Verified</Badge>
              : <Badge variant="outline" className="text-[10px] gap-1"><AlertCircle className="w-3 h-3" /> Review</Badge>
            }
          </div>

          {isWaybill ? (
            <div className="grid grid-cols-2 gap-3">
              {["tracking_number","sender_name","sender_address","receiver_name","receiver_address","weight","dimensions","service_type","date","reference"].map(f => (
                <div key={f} className={cn("space-y-0.5", !doc.extracted[f] && "opacity-40")}>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{f.replace(/_/g, " ")}</p>
                  <p className="text-sm font-medium truncate">{doc.extracted[f] || "—"}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {[
                { label: "Proof of Delivery", value: doc.extracted.proof_of_delivery === "true" ? "Present" : "Not found" },
                { label: "Recipient Present", value: doc.verification.recipient_present ? "Yes" : "No" },
                { label: "Damage Detected", value: doc.verification.damage_detected ? "Yes" : "No" },
              ].map(item => (
                <div key={item.label} className="flex justify-between"><span className="text-xs text-muted-foreground">{item.label}</span><span className="text-sm font-medium">{item.value}</span></div>
              ))}
              {doc.verification.objects_found && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Objects Detected</p>
                  <div className="flex flex-wrap gap-1">
                    {doc.verification.objects_found.map((obj, i) => (
                      <span key={i} className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium bg-secondary text-secondary-foreground">{obj}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <p className="text-xs text-muted-foreground italic border-t border-glass-border/40 pt-3">{doc.verification.notes}</p>
        </Card>

        <div className="space-y-4">
          {doc.annotated_path && (
            <Card className="overflow-hidden p-0">
              <div className="p-3 border-b border-glass-border/60 flex items-center gap-2">
                <Camera className="w-4 h-4 text-muted-foreground" />
                <span className="text-xs font-semibold">AI Analysis</span>
              </div>
              <img src={`${API}/files/${doc.annotated_path.split("/").pop()}`} alt="AI analysis" className="w-full" />
            </Card>
          )}
          <Card>
            <h2 className="text-sm font-semibold mb-3">Detections ({doc.detections.length})</h2>
            {doc.detections.length > 0 ? (
              <div className="space-y-2">
                {doc.detections.map((d, i) => (
                  <div key={i} className="flex items-center justify-between text-sm">
                    <span className="capitalize">{d.label}</span>
                    <span className="text-muted-foreground">{(d.confidence * 100).toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            ) : <p className="text-xs text-muted-foreground">No objects detected</p>}
          </Card>
        </div>
      </div>

      <div className="flex gap-3">
        <Link to="/upload" className="flex-1"><Button variant="accent" className="w-full gap-2"><ScanLine className="w-4 h-4" /> Process Another</Button></Link>
        <Link to="/documents"><Button variant="outline" className="gap-2">All Documents</Button></Link>
      </div>
    </div>
  );
}
