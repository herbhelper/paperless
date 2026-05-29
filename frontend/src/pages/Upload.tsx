import { useState, useRef, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Badge } from "@/components/Badge";
import { cn } from "@/lib/utils";
import {
  Upload as UploadIcon, FileText, X, Loader2, CheckCircle2, AlertCircle,
  ScanLine, Package, ArrowLeft,
} from "lucide-react";

const API = import.meta.env.VITE_API_URL + "/api";

type Result = {
  id: string; status: string; doc_type: string;
  extracted: Record<string, string>;
  detections: { label: string; confidence: number }[];
  verification: { verified: boolean; damage_detected: boolean; notes: string; recipient_present?: boolean; objects_found?: string[] };
  annotated_path: string | null;
};

export default function Upload() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFile = useCallback((f: File) => {
    setFile(f); setResult(null); setError(null);
    const reader = new FileReader();
    reader.onload = e => setPreview(e.target?.result as string);
    reader.readAsDataURL(f);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFile(f);
  }, [handleFile]);

  const handleUpload = async () => {
    if (!file) return;
    setProcessing(true); setError(null);
    const fd = new FormData(); fd.append("file", file);
    try {
      const res = await fetch(`${API}/upload`, { method: "POST", body: fd });
      if (!res.ok) throw new Error(`Server error: ${res.status}`);
      setResult(await res.json());
    } catch (err: any) {
      setError(err.message || "Upload failed");
    } finally { setProcessing(false); }
  };

  const reset = () => { setFile(null); setPreview(null); setResult(null); setError(null); };

  return (
    <div className="min-h-screen p-4 sm:p-6 lg:p-8 max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/"><Button variant="ghost" size="icon"><ArrowLeft className="w-4 h-4" /></Button></Link>
        <img src="/logo.png" alt="MHG Couriers" className="h-8 w-auto" />
        <div>
          <div className="eyebrow">MHG Couriers</div>
          <h1 className="text-xl font-bold tracking-tight">Upload Document</h1>
        </div>
      </div>

      {!result ? (
        <>
          <div
            onDragOver={e => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={cn(
              "border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center cursor-pointer transition-all",
              "hover:border-[hsl(var(--accent))] hover:bg-accent/5",
              dragOver ? "border-[hsl(var(--accent))] bg-accent/10 scale-[1.02]" : "border-glass-border",
            )}
          >
            <input ref={inputRef} type="file" accept="image/*,.pdf" className="hidden"
              onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
            {preview ? (
              <div className="relative inline-block">
                <img src={preview} alt="preview" className="max-h-64 rounded-xl mx-auto" />
                <button onClick={e => { e.stopPropagation(); reset(); }}
                  className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-destructive text-white grid place-items-center">
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-[hsl(var(--accent))/0.1] grid place-items-center mx-auto">
                  <UploadIcon className="w-6 h-6 text-[hsl(var(--accent))]" />
                </div>
                <div>
                  <p className="text-sm font-semibold">Drop a waybill or delivery photo here</p>
                  <p className="text-xs text-muted-foreground mt-1">or click to browse · JPG, PNG, PDF</p>
                </div>
              </div>
            )}
          </div>

          {file && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <Card className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 grid place-items-center">
                  <FileText className="w-5 h-5 text-blue-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{file.name}</p>
                  <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(1)} KB</p>
                </div>
                <Badge variant="outline">Ready</Badge>
              </Card>
              <Button onClick={handleUpload} disabled={processing} variant="accent" className="w-full mt-3 gap-2 h-11">
                {processing ? <><Loader2 className="w-4 h-4 animate-spin" /> Processing...</>
                : <><ScanLine className="w-4 h-4" /> Process with AI</>}
              </Button>
            </motion.div>
          )}
          {error && (
            <Card className="bg-destructive/5 border-destructive/20">
              <div className="flex items-center gap-2 text-sm text-destructive"><AlertCircle className="w-4 h-4" />{error}</div>
            </Card>
          )}
        </>
      ) : (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className={cn("w-8 h-8 rounded-lg grid place-items-center",
                  result.doc_type === "waybill" ? "bg-purple-500/10" : "bg-green-500/10")}>
                  {result.doc_type === "waybill"
                    ? <ScanLine className="w-4 h-4 text-purple-500" />
                    : <Package className="w-4 h-4 text-green-500" />}
                </div>
                <div>
                  <p className="text-sm font-semibold capitalize">{result.doc_type}</p>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Document Type</p>
                </div>
              </div>
              {result.verification.verified
                ? <Badge variant="success" className="gap-1"><CheckCircle2 className="w-3 h-3" /> Verified</Badge>
                : <Badge variant="outline" className="gap-1"><AlertCircle className="w-3 h-3" /> Review</Badge>
              }
            </div>

            {result.doc_type === "waybill" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {["tracking_number","sender_name","sender_address","receiver_name","receiver_address","weight","dimensions","service_type","date","reference"]
                  .filter(k => result.extracted[k])
                  .map(k => (
                    <div key={k} className={cn("space-y-0.5", !result.extracted[k] && "opacity-40")}>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{k.replace(/_/g, " ")}</p>
                      <p className="text-sm font-medium truncate">{result.extracted[k] || "—"}</p>
                    </div>
                  ))}
              </div>
            )}

            {result.doc_type === "delivery" && (
              <div className="space-y-2 text-sm">
                <div className="flex gap-4">
                  <span className="text-muted-foreground">Recipient present:</span>
                  <span className={result.verification.recipient_present ? "text-green-500 font-medium" : "text-orange-500"}>
                    {result.verification.recipient_present ? "Yes" : "Not detected"}
                  </span>
                </div>
                <div className="flex gap-4">
                  <span className="text-muted-foreground">Damage detected:</span>
                  <span className={result.verification.damage_detected ? "text-red-500 font-medium" : "text-green-500"}>
                    {result.verification.damage_detected ? "Yes" : "No"}
                  </span>
                </div>
                {result.verification.objects_found && (
                  <div className="flex gap-4">
                    <span className="text-muted-foreground">Objects found:</span>
                    <span className="font-medium">{result.verification.objects_found.join(", ")}</span>
                  </div>
                )}
              </div>
            )}

            {result.detections.length > 0 && (
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2">Detected Objects</p>
                <div className="flex flex-wrap gap-1.5">
                  {result.detections.map((d, i) => (
                    <span key={i} className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium bg-secondary text-secondary-foreground">
                      {d.label} · {(d.confidence * 100).toFixed(0)}%
                    </span>
                  ))}
                </div>
              </div>
            )}

            {result.annotated_path && (
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2">Annotated Result</p>
                <img src={`${API}/files/${result.annotated_path.split("/").pop()}`} alt="annotated" className="w-full rounded-xl border border-glass-border" />
              </div>
            )}

            <p className="text-xs text-muted-foreground italic pt-3 border-t border-glass-border/40">{result.verification.notes}</p>
          </Card>

          <div className="flex gap-3">
            <Button variant="accent" className="flex-1 gap-2" onClick={() => navigate(`/documents/${result.id}`)}>View Details</Button>
            <Button variant="outline" className="gap-2" onClick={reset}>Process Another</Button>
          </div>
        </motion.div>
      )}
    </div>
  );
}
