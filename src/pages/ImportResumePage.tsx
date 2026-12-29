import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  FileCode2,
  FileText,
  FileUp,
  History,
  Layers,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  ScanText,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type {
  EnhancementAction,
  FontFamily,
  GranularSuggestion,
  OriginalFileMetadata,
  PageSize,
  ResumeContent,
  ResumeDesign,
  ResumeRecord,
  ResumeVersionSnapshot,
  SectionKey,
  UserSettings,
} from '../types/resume';
import {
  ACCENT_SWATCHES,
  calculateCompletionScore,
  createDefaultDesign,
  createEmptyContent,
  createId,
  DEFAULT_SECTION_ORDER,
  FONT_OPTIONS,
  SECTION_META,
  TEMPLATES,
} from '../lib/defaults';
import {
  normalizeExtractedContent,
  parseRawTextLocally,
  runLocalEnhancement,
} from '../lib/localResumeParser';
import { extractPdfTextInBrowser } from '../lib/clientPdfExtract';
import { exportResumeAsJSON, exportResumeAsPDF, exportResumePrintHTML } from '../lib/printExport';
import { SectionEditorForm } from '../components/resume/SectionEditorForm';
import { ResumeTemplateEngine } from '../components/resume/ResumeTemplateEngine';
import { VersionComparePanel } from '../components/resume/VersionComparePanel';

interface ImportResumePageProps {
  settings: UserSettings;
  authToken: string | null;
  userId: string | null;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  onCompleteImport: (resume: ResumeRecord, openEditor: boolean) => void;
  onCancel: () => void;
}

type ImportStep = 1 | 2 | 3 | 4 | 5;

const STEPS: Array<{ step: ImportStep; label: string }> = [
  { step: 1, label: 'Upload' },
  { step: 2, label: 'Verify' },
  { step: 3, label: 'Enhance' },
  { step: 4, label: 'Template' },
  { step: 5, label: 'Export' },
];

const ENHANCEMENT_ACTIONS: Array<{
  action: EnhancementAction;
  label: string;
  description: string;
}> = [
  {
    action: 'improve_summary',
    label: 'Improve Summary',
    description: 'Tighten and clarify your professional summary without inventing claims.',
  },
  {
    action: 'rewrite_experience',
    label: 'Rewrite Experience',
    description: 'Replace passive phrasing in role responsibilities and bullets.',
  },
  {
    action: 'improve_projects',
    label: 'Improve Projects',
    description: 'Clarify project scope, stack, and outcomes.',
  },
  {
    action: 'correct_grammar',
    label: 'Correct Grammar',
    description: 'Fix typos, tense drift, and formatting glitches.',
  },
  {
    action: 'suggest_skills',
    label: 'Suggest Skills',
    description: 'Surface relevant skills to review before adding.',
  },
  {
    action: 'identify_missing',
    label: 'Find Missing Details',
    description: 'Flag gaps like missing dates, metrics, or contact info.',
  },
  {
    action: 'optimize_jd',
    label: 'Optimize for Job Description',
    description: 'Align wording with the target posting you supply.',
  },
  {
    action: 'ats_recommendations',
    label: 'ATS Recommendations',
    description: 'Generate advisory parsing and keyword suggestions.',
  },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function readJsonSafe(response: Response): Promise<Record<string, unknown>> {
  const contentType = response.headers.get('content-type') || '';
  const raw = await response.text();
  if (!raw.trim()) {
    return {};
  }
  if (contentType.includes('application/json') || raw.trim().startsWith('{') || raw.trim().startsWith('[')) {
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      throw new Error(`Server returned malformed JSON (HTTP ${response.status}).`);
    }
  }
  if (/^\s*<!doctype|^\s*<html/i.test(raw)) {
    throw new Error(
      `The upload API returned an HTML page instead of JSON (HTTP ${response.status}). This usually happens when the server timed out or the app preview is serving only static files without the backend.`
    );
  }
  throw new Error(raw.slice(0, 180) || `Unexpected server response (HTTP ${response.status}).`);
}

const localUploadedFiles = new Map<string, Blob>();

async function extractDocxTextInBrowser(file: File): Promise<string> {
  try {
    const buffer = await file.arrayBuffer();
    const mammothMod = await import('mammoth');
    const extractFn =
      typeof mammothMod.extractRawText === 'function'
        ? mammothMod.extractRawText
        : typeof (mammothMod as unknown as { default?: { extractRawText?: typeof mammothMod.extractRawText } }).default?.extractRawText === 'function'
        ? (mammothMod as unknown as { default: { extractRawText: typeof mammothMod.extractRawText } }).default.extractRawText
        : null;
    if (!extractFn) return '';
    const result = await extractFn({ arrayBuffer: buffer });
    return (result.value ?? '').trim().slice(0, 20000);
  } catch {
    return '';
  }
}

export async function downloadOriginalUploadedFile(
  file: OriginalFileMetadata,
  authToken: string | null
): Promise<void> {
  const cachedBlob = localUploadedFiles.get(file.id);
  if (cachedBlob) {
    const url = URL.createObjectURL(cachedBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return;
  }

  const headers: Record<string, string> = {};
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  } else if (file.guestToken) {
    headers['x-guest-file-token'] = file.guestToken;
  }
  const response = await fetch(`/api/uploads/${encodeURIComponent(file.id)}/download`, {
    method: 'GET',
    headers,
  });
  if (!response.ok) {
    const data = await readJsonSafe(response).catch(() => ({} as Record<string, unknown>));
    throw new Error(
      typeof data.error === 'string' ? data.error : 'Could not download original uploaded file.'
    );
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const ImportResumePage: React.FC<ImportResumePageProps> = ({
  settings,
  authToken,
  userId,
  onUpdateSettings,
  onCompleteImport,
  onCancel,
}) => {
  const [step, setStep] = useState<ImportStep>(1);
  const [maxUploadMb, setMaxUploadMb] = useState(10);
  const [dragActive, setDragActive] = useState(false);

  // Consent & mode controls
  const [aiConsent, setAiConsent] = useState<boolean>(settings.aiConsentRemembered);
  const [enhanceMode, setEnhanceMode] = useState<'hybrid' | 'local'>(settings.aiMode);

  // Upload & parsing state
  const [uploading, setUploading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [needsOcr, setNeedsOcr] = useState(false);
  const [extractionSource, setExtractionSource] = useState<'parser' | 'gemini' | 'gemini-ocr' | 'local' | null>(null);

  // Preserved original document & extracted text
  const [originalFile, setOriginalFile] = useState<OriginalFileMetadata | null>(null);
  const [rawText, setRawText] = useState('');
  const [showRawText, setShowRawText] = useState(true);

  // Structured resume state
  const [resumeTitle, setResumeTitle] = useState('Imported Resume');
  const [draftContent, setDraftContent] = useState<ResumeContent>(() => createEmptyContent());
  const [design, setDesign] = useState<ResumeDesign>(() => ({
    ...createDefaultDesign(settings.defaultTemplateId),
    pageSize: settings.defaultPageSize,
  }));
  const [activeSection, setActiveSection] = useState<SectionKey>('personal');
  const [missingFacts, setMissingFacts] = useState<string[]>([]);
  const [extractionNotes, setExtractionNotes] = useState<string[]>([]);

  // Version management (immutable original snapshot is always preserved)
  const [versions, setVersions] = useState<ResumeVersionSnapshot[]>([]);
  const [nextVersionNumber, setNextVersionNumber] = useState(1);

  // Step 3 Enhancement state
  const [enhanceTab, setEnhanceTab] = useState<'suggestions' | 'compare'>('suggestions');
  const [targetRole, setTargetRole] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [runningAction, setRunningAction] = useState<EnhancementAction | null>(null);
  const [enhanceStatus, setEnhanceStatus] = useState<string | null>(null);
  const [enhanceError, setEnhanceError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<GranularSuggestion[]>([]);
  const [draftDirtySinceSnapshot, setDraftDirtySinceSnapshot] = useState(false);

  // Step 4 & 5 Export / Preview state
  const [previewZoom, setPreviewZoom] = useState(0.66);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const printRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const savedRecordIdRef = useRef<string>(createId('res'));

  useEffect(() => {
    fetch('/api/uploads/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.maxUploadMb === 'number') {
          setMaxUploadMb(data.maxUploadMb);
        }
      })
      .catch(() => undefined);
  }, []);

  const completionScore = useMemo(() => calculateCompletionScore(draftContent), [draftContent]);

  const activeTemplate = useMemo(
    () => TEMPLATES.find((t) => t.id === design.templateId) ?? TEMPLATES[0],
    [design.templateId]
  );

  const authHeaders = useMemo<Record<string, string>>(() => {
    const h: Record<string, string> = {};
    if (authToken) h.Authorization = `Bearer ${authToken}`;
    return h;
  }, [authToken]);

  const handleDownloadOriginal = async () => {
    if (!originalFile) return;
    setDownloadError(null);
    try {
      await downloadOriginalUploadedFile(originalFile, authToken);
    } catch (err: unknown) {
      setDownloadError(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  const applyExtractedStructure = (
    nextContent: ResumeContent,
    sourceLabel: 'gemini' | 'gemini-ocr' | 'local',
    facts: string[],
    notes: string[],
    fileMeta: OriginalFileMetadata | null
  ) => {
    setDraftContent(nextContent);
    setExtractionSource(sourceLabel);
    setMissingFacts(facts);
    setExtractionNotes(notes);
    if (nextContent.personal.fullName) {
      setResumeTitle(`${nextContent.personal.fullName} — Resume`);
    } else if (fileMeta?.fileName) {
      setResumeTitle(fileMeta.fileName.replace(/\.(pdf|docx|doc)$/i, '') || 'Imported Resume');
    }
  };

  const runAIExtraction = async (params: {
    file: OriginalFileMetadata;
    text: string;
    useOcr: boolean;
  }) => {
    setExtracting(true);
    setUploadError(null);
    try {
      let data: Record<string, unknown>;
      const cachedFile = localUploadedFiles.get(params.file.id);

      if (!params.text.trim() && cachedFile instanceof File && params.file.ext === 'pdf') {
        const retryForm = new FormData();
        retryForm.append('file', cachedFile);
        retryForm.append('consent', 'true');
        retryForm.append('runOcr', 'true');
        const retryRes = await fetch('/api/resumes/upload', {
          method: 'POST',
          headers: authHeaders,
          body: retryForm,
        });
        data = await readJsonSafe(retryRes);
        if (!retryRes.ok) {
          throw new Error(typeof data.error === 'string' ? data.error : 'AI extraction could not complete.');
        }
        if (!data.structuredContent) {
          const warnMsg =
            Array.isArray(data.warnings) && typeof data.warnings[0] === 'string'
              ? data.warnings[0]
              : 'AI extraction could not complete.';
          throw new Error(warnMsg);
        }
        data = {
          ...data,
          content: data.structuredContent,
          extractionNotes: data.warnings,
        };
      } else {
        const res = await fetch('/api/resumes/extract', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...authHeaders,
          },
          body: JSON.stringify({
            fileId: params.file.id,
            guestToken: params.file.guestToken ?? undefined,
            rawText: params.text,
            useOcr: params.useOcr,
            consent: true,
          }),
        });
        data = await readJsonSafe(res);
        if (!res.ok) {
          throw new Error(typeof data.error === 'string' ? data.error : 'AI extraction could not complete.');
        }
      }

      const normalized = normalizeExtractedContent(data.content);
      const updatedText = typeof data.extractedText === 'string' && data.extractedText.trim()
        ? data.extractedText
        : params.text;
      setRawText(updatedText);
      const updatedMeta: OriginalFileMetadata = {
        ...params.file,
        usedOcr: Boolean(data.usedOcr || params.file.usedOcr),
        extractedText: updatedText,
      };
      setOriginalFile(updatedMeta);
      if (data.usedOcr) setNeedsOcr(false);

      applyExtractedStructure(
        normalized,
        data.usedOcr ? 'gemini-ocr' : 'gemini',
        Array.isArray(data.missingFacts) ? data.missingFacts : [],
        Array.isArray(data.extractionNotes) ? data.extractionNotes : [],
        updatedMeta
      );
      setStep(2);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'AI extraction failed.';
      if (params.text.trim()) {
        const local = parseRawTextLocally(params.text);
        applyExtractedStructure(
          local.content,
          'local',
          local.missingFacts,
          [
            `Gemini AI was temporarily unavailable (${msg.replace(/\s*You can retry.*$/i, '').slice(0, 110)}). Parsed automatically with the offline Local Parser so you can continue right away.`,
          ],
          params.file
        );
        setUploadError(null);
        setStep(2);
      } else {
        setUploadError(
          /local parser/i.test(msg) ? msg : `${msg} You can continue using the offline Local Parser below.`
        );
      }
    } finally {
      setExtracting(false);
    }
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setWarnings([]);
    setNeedsOcr(false);
    setDownloadError(null);

    const extMatch = file.name.toLowerCase().match(/\.(pdf|docx|doc)$/);
    if (!extMatch) {
      setUploadError('Unsupported file format. Please upload a PDF, DOCX, or DOC resume.');
      return;
    }
    if (file.size === 0) {
      setUploadError('This file is empty. Please choose a valid resume document.');
      return;
    }
    if (file.size > maxUploadMb * 1024 * 1024) {
      setUploadError(`File exceeds the ${maxUploadMb} MB limit. Compress the document and try again.`);
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('consent', aiConsent ? 'true' : 'false');
      formData.append('runOcr', aiConsent ? 'true' : 'false');

      let browserExtractedText = '';
      let browserPageCount = 0;
      if (extMatch[1] === 'docx') {
        browserExtractedText = await extractDocxTextInBrowser(file);
        if (browserExtractedText) {
          formData.append('clientExtractedText', browserExtractedText);
        }
      } else if (extMatch[1] === 'pdf') {
        const pdfResult = await extractPdfTextInBrowser(file);
        browserExtractedText = pdfResult.text;
        browserPageCount = pdfResult.pageCount;
        if (browserExtractedText) {
          formData.append('clientExtractedText', browserExtractedText);
        }
      }

      const res = await fetch('/api/resumes/upload', {
        method: 'POST',
        headers: authHeaders,
        body: formData,
      });
      const data = await readJsonSafe(res);
      if (!res.ok) {
        throw new Error(typeof data.error === 'string' ? data.error : 'Could not process the uploaded file.');
      }

      const fileObj = (data.file && typeof data.file === 'object' ? data.file : {}) as Omit<OriginalFileMetadata, 'extractedText'>;
      const extractedStr =
        typeof data.extractedText === 'string' && data.extractedText.trim()
          ? data.extractedText
          : browserExtractedText;
      const fileMeta: OriginalFileMetadata = {
        ...fileObj,
        pageCount: browserPageCount || fileObj.pageCount || 1,
        extractedText: extractedStr,
      };
      if (fileMeta.id) {
        localUploadedFiles.set(fileMeta.id, file);
      }
      setOriginalFile(fileMeta);
      setRawText(extractedStr);
      setWarnings(Array.isArray(data.warnings) ? (data.warnings as string[]) : []);
      setNeedsOcr(Boolean(data.needsOcr));
      setVersions([]);
      setNextVersionNumber(1);
      setSuggestions([]);

      if (data.structuredContent) {
        const normalized = normalizeExtractedContent(data.structuredContent);
        applyExtractedStructure(
          normalized,
          data.usedOcr ? 'gemini-ocr' : 'gemini',
          Array.isArray(data.missingFacts) ? (data.missingFacts as string[]) : [],
          Array.isArray(data.warnings) ? (data.warnings as string[]) : [],
          fileMeta
        );
      } else if (data.needsOcr && aiConsent && !data.attemptedCloudOcr) {
        // Upload succeeded immediately; now run OCR as a separate step so the original file is preserved even if OCR fails
        setUploading(false);
        await runAIExtraction({ file: fileMeta, text: extractedStr, useOcr: true });
        return;
      } else if (extractedStr && !data.needsOcr) {
        if (aiConsent) {
          setUploading(false);
          await runAIExtraction({ file: fileMeta, text: extractedStr, useOcr: false });
          return;
        }
        const local = parseRawTextLocally(extractedStr);
        applyExtractedStructure(
          local.content,
          'local',
          local.missingFacts,
          ['Parsed offline using the local rule-based parser. Verify every field before saving.'],
          fileMeta
        );
      } else {
        setExtractionSource('parser');
      }
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleUseLocalParse = () => {
    const local = parseRawTextLocally(rawText);
    applyExtractedStructure(
      local.content,
      'local',
      local.missingFacts,
      ['Parsed offline with the deterministic local parser. Review all extracted fields below.'],
      originalFile
    );
    setUploadError(null);
    setStep(2);
  };

  const handleConfirmOriginalAndContinue = () => {
    // Preserve immutable original snapshot exactly once unless user intentionally hasn't locked it yet
    if (!versions.some((v) => v.isOriginal)) {
      const originalSnapshot: ResumeVersionSnapshot = {
        version: 0,
        label: 'Original Uploaded Resume',
        savedAt: new Date().toISOString(),
        isOriginal: true,
        content: structuredClone(draftContent),
        design: structuredClone(design),
      };
      setVersions([originalSnapshot]);
      setNextVersionNumber(1);
    }
    setDraftDirtySinceSnapshot(false);
    setStep(3);
  };

  const handleRunEnhancement = async (action: EnhancementAction) => {
    setEnhanceError(null);
    setEnhanceStatus(null);
    setRunningAction(action);

    try {
      if (enhanceMode === 'hybrid') {
        if (!aiConsent) {
          setEnhanceError('Check the AI consent box above or switch to Local Mode to run deterministic enhancements offline.');
          return;
        }
        const res = await fetch('/api/resumes/enhance', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...authHeaders,
          },
          body: JSON.stringify({
            action,
            content: draftContent,
            jobDescription: jobDescription.trim() || undefined,
            targetRole: targetRole.trim() || undefined,
            consent: true,
          }),
        });
        const data = await readJsonSafe(res);
        if (!res.ok) {
          throw new Error(typeof data.error === 'string' ? data.error : 'AI enhancement request failed.');
        }

        const incoming: GranularSuggestion[] = Array.isArray(data.suggestions)
          ? (data.suggestions as GranularSuggestion[]).map((s: GranularSuggestion) => ({
              ...s,
              id: s.id || createId('sug'),
              status: 'pending' as const,
            }))
          : [];
        setSuggestions((prev) => [...incoming, ...prev]);
        setEnhanceStatus(typeof data.summary === 'string' && data.summary ? data.summary : `Added ${incoming.length} suggestion(s) via Gemini AI.`);
      } else {
        const local = runLocalEnhancement({
          action,
          content: draftContent,
          jobDescription,
        });
        setSuggestions((prev) => [...local.suggestions, ...prev]);
        setEnhanceStatus(local.summary);
      }
    } catch (err: unknown) {
      setEnhanceError(
        `${err instanceof Error ? err.message : 'Enhancement failed.'} You can switch to Local Mode for offline checks.`
      );
    } finally {
      setRunningAction(null);
    }
  };

  const applySuggestionToDraft = (sug: GranularSuggestion) => {
    if (sug.section === 'summary' || (sug.section === 'grammar' && !sug.itemIndex)) {
      if (sug.proposed.trim()) {
        setDraftContent((prev) => ({ ...prev, summary: sug.proposed.trim() }));
        setDraftDirtySinceSnapshot(true);
      }
    } else if (sug.section === 'experience') {
      const idx = typeof sug.itemIndex === 'number' && draftContent.experience[sug.itemIndex]
        ? sug.itemIndex
        : 0;
      if (draftContent.experience[idx] && sug.proposed.trim()) {
        const lines = sug.proposed
          .split('\n')
          .map((l) => l.replace(/^[•\-\*]\s*/, '').trim())
          .filter(Boolean);
        setDraftContent((prev) => {
          const nextExp = [...prev.experience];
          const item = nextExp[idx];
          if (item) {
            nextExp[idx] = {
              ...item,
              responsibilities: lines[0] ?? item.responsibilities,
              achievements: lines.length > 1 ? lines.slice(1) : item.achievements,
            };
          }
          return { ...prev, experience: nextExp };
        });
        setDraftDirtySinceSnapshot(true);
      }
    } else if (sug.section === 'projects') {
      const idx = typeof sug.itemIndex === 'number' && draftContent.projects[sug.itemIndex]
        ? sug.itemIndex
        : 0;
      if (draftContent.projects[idx] && sug.proposed.trim()) {
        setDraftContent((prev) => {
          const nextProj = [...prev.projects];
          if (nextProj[idx]) {
            nextProj[idx] = { ...nextProj[idx], description: sug.proposed.trim() };
          }
          return { ...prev, projects: nextProj };
        });
        setDraftDirtySinceSnapshot(true);
      }
    } else if (sug.section === 'skills') {
      const incomingSkills = sug.proposed
        .split(/[,;\n]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2 && s.length <= 45);
      if (incomingSkills.length > 0) {
        setDraftContent((prev) => ({
          ...prev,
          skills: {
            ...prev.skills,
            technical: Array.from(new Set([...prev.skills.technical, ...incomingSkills])),
          },
        }));
        setDraftDirtySinceSnapshot(true);
      }
    }

    setSuggestions((prev) =>
      prev.map((s) => (s.id === sug.id ? { ...s, status: 'accepted' } : s))
    );
  };

  const handleRejectSuggestion = (id: string) => {
    setSuggestions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: 'rejected' } : s))
    );
  };

  const handleUpdateSuggestionText = (id: string, proposed: string) => {
    setSuggestions((prev) => prev.map((s) => (s.id === id ? { ...s, proposed } : s)));
  };

  const handleSaveNewVersion = (label?: string) => {
    const versionNum = nextVersionNumber;
    const snap: ResumeVersionSnapshot = {
      version: versionNum,
      label: label || `Enhanced v${versionNum}`,
      savedAt: new Date().toISOString(),
      content: structuredClone(draftContent),
      design: structuredClone(design),
    };
    setVersions((prev) => [snap, ...prev]);
    setNextVersionNumber((n) => n + 1);
    setDraftDirtySinceSnapshot(false);
    setEnhanceStatus(`Saved version v${versionNum} separately. Original uploaded content remains intact.`);
  };

  const handleRestoreVersion = (versionNumber: number) => {
    const snap = versions.find((v) => v.version === versionNumber);
    if (!snap) return;
    setDraftContent(structuredClone(snap.content));
    setDesign(structuredClone(snap.design));
    setDraftDirtySinceSnapshot(true);
    setEnhanceStatus(
      `Restored ${snap.isOriginal ? 'Original Uploaded Resume' : `v${snap.version}`} into your working draft.`
    );
  };

  const buildFinalResumeRecord = (): ResumeRecord => {
    const now = new Date().toISOString();
    const allVersions = [...versions];
    if (!allVersions.some((v) => v.isOriginal)) {
      allVersions.push({
        version: 0,
        label: 'Original Uploaded Resume',
        savedAt: now,
        isOriginal: true,
        content: structuredClone(draftContent),
        design: structuredClone(design),
      });
    }
    const finalVersion = draftDirtySinceSnapshot ? nextVersionNumber : Math.max(1, nextVersionNumber - 1);
    if (draftDirtySinceSnapshot) {
      allVersions.unshift({
        version: finalVersion,
        label: `Imported Draft v${finalVersion}`,
        savedAt: now,
        content: structuredClone(draftContent),
        design: structuredClone(design),
      });
    }

    return {
      id: savedRecordIdRef.current,
      userId,
      title: resumeTitle.trim() || 'Imported Resume',
      content: structuredClone(draftContent),
      design: structuredClone(design),
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      hiddenSections: [],
      version: finalVersion,
      versions: allVersions,
      originalFile: originalFile ? { ...originalFile } : null,
      completionScore: calculateCompletionScore(draftContent),
      createdAt: now,
      updatedAt: now,
    };
  };

  const acceptedCount = suggestions.filter((s) => s.status === 'accepted').length;
  const rejectedCount = suggestions.filter((s) => s.status === 'rejected').length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Page Header */}
      <div className="no-print flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <button
            type="button"
            onClick={onCancel}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#111827] dark:text-slate-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </button>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111827] dark:text-white">
            Import &amp; Enhance Resume
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Upload a PDF, DOCX, or DOC file. We preserve your original document separately and let you verify every extracted field before saving.
          </p>
        </div>

        {originalFile && (
          <button
            type="button"
            onClick={handleDownloadOriginal}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5 text-[#0EA5A4]" />
            Download Original ({originalFile.ext.toUpperCase()})
          </button>
        )}
      </div>

      {downloadError && (
        <div className="no-print mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{downloadError}</span>
        </div>
      )}

      {/* Guided Stepper */}
      <nav aria-label="Import workflow steps" className="no-print mt-6 flex items-center gap-2 overflow-x-auto border-b border-slate-200 dark:border-slate-800 pb-4">
        {STEPS.map((item, idx) => {
          const isCurrent = step === item.step;
          const isDone = step > item.step;
          const canJump = Boolean(originalFile) && (item.step <= step || (item.step === 2 && Boolean(rawText)));
          return (
            <React.Fragment key={item.step}>
              <button
                type="button"
                disabled={!canJump && !isCurrent}
                onClick={() => canJump && setStep(item.step)}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  isCurrent
                    ? 'bg-[#635BFF] text-white'
                    : isDone
                    ? 'bg-teal-50 text-[#0EA5A4] dark:bg-teal-950/40 dark:text-teal-300'
                    : 'text-slate-500 dark:text-slate-400 disabled:opacity-50'
                }`}
              >
                <span className="font-mono tabular-nums">
                  {isDone ? '✓' : item.step}
                </span>
                <span>{item.label}</span>
              </button>
              {idx < STEPS.length - 1 && (
                <div className="h-px w-6 shrink-0 bg-slate-200 dark:bg-slate-800" />
              )}
            </React.Fragment>
          );
        })}
      </nav>

      {/* ================================================================= */}
      {/* STEP 1: UPLOAD & REAL DOCUMENT PARSING                            */}
      {/* ================================================================= */}
      {step === 1 && (
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-5">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                void handleFileUpload(e.dataTransfer.files?.[0]);
              }}
              className={`rounded-2xl border-2 border-dashed p-10 text-center transition-colors ${
                dragActive
                  ? 'border-[#635BFF] bg-indigo-50/50 dark:bg-indigo-950/20'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.doc,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword"
                className="hidden"
                onChange={(e) => {
                  void handleFileUpload(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              {uploading || extracting ? (
                <div className="space-y-3 py-4">
                  <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#635BFF]" />
                  <div className="text-sm font-bold text-[#111827] dark:text-white">
                    {extracting ? 'Extracting structured sections with AI…' : 'Validating & parsing document…'}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Preserving original file separately and scanning document text.
                  </p>
                </div>
              ) : (
                <>
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-[#635BFF]">
                    <FileUp className="h-6 w-6" />
                  </div>
                  <h2 className="mt-4 text-base font-bold text-[#111827] dark:text-white">
                    Drop your existing resume here
                  </h2>
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    Supports PDF (including scanned OCR), DOCX, and legacy DOC · Max {maxUploadMb} MB
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#635BFF] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#5249F5] transition-colors"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Choose Resume File
                  </button>
                </>
              )}
            </div>

            {uploadError && (
              <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 p-4 text-xs text-red-700 dark:text-red-300 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{uploadError}</span>
                </div>
                {originalFile && rawText && (
                  <button
                    type="button"
                    onClick={handleUseLocalParse}
                    className="rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-[#111827] dark:text-white hover:bg-slate-50"
                  >
                    Continue with Local Offline Parser
                  </button>
                )}
              </div>
            )}

            {/* Post-upload file receipt & scanned PDF OCR option */}
            {originalFile && !uploading && !extracting && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-teal-50 dark:bg-teal-950/40 p-2 text-[#0EA5A4]">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-[#111827] dark:text-white">
                        {originalFile.fileName}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {originalFile.ext.toUpperCase()} · {formatBytes(originalFile.sizeBytes)} · {originalFile.pageCount} page{originalFile.pageCount === 1 ? '' : 's'}
                        {originalFile.usedOcr ? ' · OCR Applied' : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadOriginal}
                    className="text-xs font-semibold text-[#635BFF] hover:underline"
                  >
                    Download Original
                  </button>
                </div>

                {warnings.length > 0 && (
                  <ul className="space-y-1 text-xs text-amber-700 dark:text-amber-300">
                    {warnings.map((w, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                        <span>{w}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {needsOcr && (
                  <div className="rounded-lg border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30 p-3.5 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#111827] dark:text-white">
                      <ScanText className="h-4 w-4 text-[#635BFF]" />
                      Scanned or image-based PDF detected
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Minimal selectable text was found. Run multimodal AI OCR to transcribe the pages into editable structured sections without fabricating missing facts.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (!aiConsent) {
                          setUploadError('Please grant AI extraction consent in the panel on the right to run OCR on scanned PDFs.');
                          return;
                        }
                        void runAIExtraction({ file: originalFile, text: rawText, useOcr: true });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#635BFF] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#5249F5]"
                    >
                      <ScanText className="h-3.5 w-3.5" />
                      Run OCR &amp; AI Extraction
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {rawText && (
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#111827] dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-[#111827] hover:bg-slate-800 dark:hover:bg-slate-200"
                    >
                      Verify Extracted Data
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {rawText && extractionSource !== 'gemini' && extractionSource !== 'gemini-ocr' && aiConsent && (
                    <button
                      type="button"
                      onClick={() => void runAIExtraction({ file: originalFile, text: rawText, useOcr: false })}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#635BFF]" />
                      Run AI Structured Extraction
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right privacy & consent card */}
          <aside className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#111827] dark:text-white">
                <ShieldCheck className="h-4 w-4 text-[#0EA5A4]" />
                Processing &amp; Privacy Options
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                <input
                  type="checkbox"
                  checked={aiConsent}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setAiConsent(checked);
                    onUpdateSettings({ aiConsentRemembered: checked });
                  }}
                  className="mt-0.5 rounded border-slate-300"
                />
                <span>
                  Allow sending extracted text (or scanned PDF pages for OCR) to our AI extraction service. Missing facts are never invented—empty fields remain blank for you to verify.
                </span>
              </label>

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Leave unchecked to parse strictly with our local offline rule-based extractor.
              </p>

              <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-2.5 text-xs text-slate-600 dark:text-slate-400">
                <div className="font-semibold text-[#111827] dark:text-white">What happens after upload:</div>
                <ol className="list-decimal space-y-1.5 pl-4">
                  <li>Real parser verifies file signature, size, and encryption status.</li>
                  <li>Original uploaded file is saved separately and never overwritten.</li>
                  <li>You inspect and edit every extracted field before importing.</li>
                  <li>Apply individual Accept/Reject enhancements and save versions.</li>
                  <li>Convert to any ResumeCraft AI template and export PDF + original.</li>
                </ol>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP 2: EDITABLE VERIFICATION SCREEN                              */}
      {/* ================================================================= */}
      {step === 2 && (
        <div className="mt-6 space-y-5">
          {/* Top verification metadata bar */}
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 sm:flex-row sm:items-center">
            <div className="flex-1 space-y-1">
              <label htmlFor="import-title" className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Resume Title
              </label>
              <input
                id="import-title"
                type="text"
                value={resumeTitle}
                onChange={(e) => setResumeTitle(e.target.value)}
                className="w-full max-w-md rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-bold text-[#111827] dark:text-white focus:border-[#635BFF] focus:outline-none"
              />
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Source: {extractionSource === 'gemini-ocr' ? 'Gemini Multimodal OCR' : extractionSource === 'gemini' ? 'Gemini AI Structured Extraction' : 'Local Rule-Based Parser'}
                <span aria-hidden="true"> · </span>
                <span className="font-mono tabular-nums">{completionScore}%</span> complete
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {originalFile && rawText && (
                <button
                  type="button"
                  disabled={extracting}
                  onClick={() => {
                    if (!aiConsent) {
                      setUploadError('Enable AI consent on Step 1 before running AI extraction.');
                      return;
                    }
                    void runAIExtraction({ file: originalFile, text: rawText, useOcr: false });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                >
                  {extracting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                  Re-extract with AI
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowRawText((v) => !v)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {showRawText ? 'Hide Raw Text' : 'Show Raw Text'}
              </button>
              <button
                type="button"
                onClick={handleConfirmOriginalAndContinue}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#635BFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5249F5]"
              >
                Lock Original &amp; Enhance
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {uploadError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
              {uploadError}
            </div>
          )}

          {(missingFacts.length > 0 || extractionNotes.length > 0) && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {missingFacts.length > 0 && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/50 dark:bg-amber-950/20 p-4">
                  <div className="text-xs font-bold text-amber-900 dark:text-amber-200 mb-1.5">
                    Missing / Unverified Details (Left Blank Intentionally)
                  </div>
                  <ul className="list-disc space-y-1 pl-4 text-xs text-amber-800 dark:text-amber-300">
                    {missingFacts.map((fact, idx) => (
                      <li key={idx}>{fact}</li>
                    ))}
                  </ul>
                </div>
              )}
              {extractionNotes.length > 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4">
                  <div className="text-xs font-bold text-[#111827] dark:text-white mb-1.5">
                    Extraction Notes
                  </div>
                  <ul className="list-disc space-y-1 pl-4 text-xs text-slate-600 dark:text-slate-400">
                    {extractionNotes.map((n, idx) => (
                      <li key={idx}>{n}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className={`grid grid-cols-1 gap-6 ${showRawText ? 'lg:grid-cols-12' : ''}`}>
            <div className={showRawText ? 'lg:col-span-8' : ''}>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-hidden">
                {/* Section tabs */}
                <div className="flex gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800 p-2.5">
                  {DEFAULT_SECTION_ORDER.map((key) => {
                    const count =
                      key === 'experience' ? draftContent.experience.length
                        : key === 'education' ? draftContent.education.length
                        : key === 'projects' ? draftContent.projects.length
                        : key === 'certifications' ? draftContent.certifications.length
                        : key === 'skills'
                        ? draftContent.skills.technical.length + draftContent.skills.soft.length + draftContent.skills.industry.length
                        : null;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setActiveSection(key)}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          activeSection === key
                            ? 'bg-indigo-50 text-[#635BFF] dark:bg-indigo-950/50'
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {SECTION_META[key].shortLabel}
                        {count !== null && count > 0 ? (
                          <span className="ml-1 font-mono tabular-nums text-[10px] opacity-75">
                            ({count})
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
                <div className="p-5">
                  <SectionEditorForm
                    section={activeSection}
                    content={draftContent}
                    onChange={(next) => {
                      setDraftContent(next);
                      setDraftDirtySinceSnapshot(true);
                    }}
                  />
                </div>
              </div>
            </div>

            {showRawText && (
              <aside className="lg:col-span-4">
                <div className="sticky top-20 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#111827] dark:text-white">
                      Raw Extracted Text
                    </span>
                    <span className="font-mono text-[10px] tabular-nums text-slate-400">
                      {rawText.length.toLocaleString()} chars
                    </span>
                  </div>
                  <pre className="max-h-[540px] overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 dark:bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800">
                    {rawText || 'No raw text extracted yet.'}
                  </pre>
                </div>
              </aside>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP 3: INDEPENDENT ENHANCEMENTS & VERSION COMPARISON             */}
      {/* ================================================================= */}
      {step === 3 && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setEnhanceTab('suggestions')}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  enhanceTab === 'suggestions'
                    ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Enhancements
              </button>
              <button
                type="button"
                onClick={() => setEnhanceTab('compare')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  enhanceTab === 'compare'
                    ? 'bg-white dark:bg-slate-900 text-[#111827] dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <History className="h-3.5 w-3.5" />
                Compare Versions ({versions.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleSaveNewVersion()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-[#111827] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Save className="h-3.5 w-3.5 text-[#0EA5A4]" />
                Save as New Version{draftDirtySinceSnapshot ? ' *' : ''}
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#635BFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5249F5]"
              >
                Choose Template
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {enhanceTab === 'compare' ? (
            <VersionComparePanel versions={versions} onRestore={handleRestoreVersion} />
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left Action Controls */}
              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#111827] dark:text-white">Enhancement Mode</span>
                    <div className="flex rounded-md bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setEnhanceMode('hybrid')}
                        className={`rounded px-2.5 py-1 ${
                          enhanceMode === 'hybrid'
                            ? 'bg-white dark:bg-slate-900 text-[#635BFF] shadow-sm'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Hybrid AI
                      </button>
                      <button
                        type="button"
                        onClick={() => setEnhanceMode('local')}
                        className={`rounded px-2.5 py-1 ${
                          enhanceMode === 'local'
                            ? 'bg-white dark:bg-slate-900 text-[#0EA5A4] shadow-sm'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Local Only
                      </button>
                    </div>
                  </div>

                  {enhanceMode === 'hybrid' && (
                    <label className="flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={aiConsent}
                        onChange={(e) => {
                          setAiConsent(e.target.checked);
                          onUpdateSettings({ aiConsentRemembered: e.target.checked });
                        }}
                        className="mt-0.5"
                      />
                      <span>Consent to send working resume draft to Gemini AI for requested actions.</span>
                    </label>
                  )}

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Target Role (Optional)
                    </label>
                    <input
                      type="text"
                      value={targetRole}
                      onChange={(e) => setTargetRole(e.target.value)}
                      placeholder="e.g. Senior Product Manager"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-[#111827] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Job Description (Optional — improves JD &amp; ATS actions)
                    </label>
                    <textarea
                      rows={4}
                      value={jobDescription}
                      onChange={(e) => setJobDescription(e.target.value)}
                      placeholder="Paste target job description requirements here..."
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-[#111827] dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
                  {ENHANCEMENT_ACTIONS.map((item) => {
                    const busy = runningAction === item.action;
                    return (
                      <button
                        key={item.action}
                        type="button"
                        disabled={runningAction !== null}
                        onClick={() => void handleRunEnhancement(item.action)}
                        className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-4 py-3 text-left transition-colors hover:border-[#635BFF] disabled:opacity-60"
                      >
                        <div>
                          <div className="text-xs font-bold text-[#111827] dark:text-white">
                            {item.label}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {item.description}
                          </div>
                        </div>
                        {busy ? (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#635BFF] mt-0.5" />
                        ) : (
                          <Sparkles className="h-4 w-4 shrink-0 text-[#635BFF] mt-0.5" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Suggestions Stream */}
              <div className="lg:col-span-7 space-y-4">
                {enhanceError && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 p-3.5 text-xs text-red-700 dark:text-red-300">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{enhanceError}</span>
                  </div>
                )}

                {enhanceStatus && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-teal-200 dark:border-teal-900 bg-teal-50/60 dark:bg-teal-950/30 px-4 py-2.5 text-xs text-[#0f766e] dark:text-teal-300">
                    <span className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      {enhanceStatus}
                    </span>
                    <span className="font-mono tabular-nums text-[11px] shrink-0">
                      {acceptedCount} accepted · {rejectedCount} rejected
                    </span>
                  </div>
                )}

                {suggestions.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] px-6 py-16 text-center">
                    <Sparkles className="mx-auto h-8 w-8 text-slate-400" />
                    <h3 className="mt-3 text-sm font-bold text-[#111827] dark:text-white">
                      Run any enhancement action independently
                    </h3>
                    <p className="mx-auto mt-1.5 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                      Every suggestion appears here for side-by-side review. Your original uploaded resume is locked as a protected version and never overwritten automatically.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {suggestions.map((sug) => {
                      const isAccepted = sug.status === 'accepted';
                      const isRejected = sug.status === 'rejected';
                      const applicable = ['summary', 'experience', 'projects', 'skills', 'grammar'].includes(sug.section);

                      return (
                        <div
                          key={sug.id}
                          className={`rounded-xl border p-4 space-y-3 transition-colors ${
                            isAccepted
                              ? 'border-teal-300 dark:border-teal-800 bg-teal-50/30 dark:bg-teal-950/20'
                              : isRejected
                              ? 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 opacity-70'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="text-xs font-bold text-[#111827] dark:text-white">
                                {sug.label}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {sug.section.toUpperCase()} · {sug.reason}
                              </div>
                            </div>
                            <span className="text-[11px] font-semibold">
                              {isAccepted ? (
                                <span className="text-[#0EA5A4]">Accepted</span>
                              ) : isRejected ? (
                                <span className="text-slate-400">Rejected</span>
                              ) : (
                                <span className="text-[#635BFF]">Pending review</span>
                              )}
                            </span>
                          </div>

                          {sug.original && (
                            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5 text-xs text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                                Current
                              </div>
                              {sug.original}
                            </div>
                          )}

                          <div>
                            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#635BFF]">
                              Proposed {applicable ? '(Editable before accepting)' : '(Advisory)'}
                            </div>
                            <textarea
                              rows={Math.min(6, Math.max(2, sug.proposed.split('\n').length + 1))}
                              value={sug.proposed}
                              disabled={isAccepted || isRejected}
                              onChange={(e) => handleUpdateSuggestionText(sug.id, e.target.value)}
                              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs leading-relaxed text-[#111827] dark:text-slate-100 disabled:opacity-75"
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {!isAccepted && !isRejected && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => applySuggestionToDraft(sug)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#0EA5A4] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0c8d8c]"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  {applicable ? 'Accept & Apply' : 'Mark Reviewed'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRejectSuggestion(sug.id)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                                >
                                  <X className="h-3.5 w-3.5" />
                                  Reject
                                </button>
                              </>
                            )}
                            {(isAccepted || isRejected) && (
                              <button
                                type="button"
                                onClick={() =>
                                  setSuggestions((prev) =>
                                    prev.map((s) => (s.id === sug.id ? { ...s, status: 'pending' } : s))
                                  )
                                }
                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#111827] dark:hover:text-white"
                              >
                                <RotateCcw className="h-3 w-3" />
                                Reopen
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP 4: TEMPLATE CONVERSION & LIVE PREVIEW                        */}
      {/* ================================================================= */}
      {step === 4 && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4 space-y-5">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#111827] dark:text-white">
                <Layers className="h-4 w-4 text-[#635BFF]" />
                Convert to Template
              </div>
              <div className="grid grid-cols-2 gap-2">
                {TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() =>
                      setDesign((prev) => ({
                        ...prev,
                        templateId: tpl.id,
                        accentColor: tpl.defaultAccent,
                        secondaryColor: tpl.defaultSecondary ?? '#0F172A',
                        fontFamily: tpl.defaultFont,
                        headerAlignment: tpl.id === 'executive' || tpl.id === 'ivy-league' ? 'center' : 'left',
                        ...(tpl.id === 'modern-profile' || tpl.id === 'elegant' ? { showPhoto: true, photoStyle: 'circle' } : {}),
                        ...(tpl.id === 'stylish' ? { backgroundStyle: 'corner-wave' } : {}),
                      }))
                    }
                    className={`rounded-lg border p-2.5 text-left text-xs transition-colors ${
                      design.templateId === tpl.id
                        ? 'border-[#635BFF] bg-indigo-50/60 dark:bg-indigo-950/40 font-bold text-[#635BFF]'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                    }`}
                  >
                    <div>{tpl.name}</div>
                    <div className="mt-0.5 text-[10px] font-normal text-slate-500">
                      {tpl.atsFriendly ? 'ATS-Friendly' : 'Two-Column'}
                    </div>
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Accent Color
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {ACCENT_SWATCHES.map((sw) => (
                    <button
                      key={sw.value}
                      type="button"
                      title={sw.name}
                      onClick={() => setDesign((prev) => ({ ...prev, accentColor: sw.value }))}
                      className={`h-6 w-6 rounded-full border-2 ${
                        design.accentColor === sw.value ? 'border-[#635BFF] scale-110' : 'border-white dark:border-slate-900'
                      }`}
                      style={{ backgroundColor: sw.value }}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Typography
                  </label>
                  <select
                    value={design.fontFamily}
                    onChange={(e) => setDesign((prev) => ({ ...prev, fontFamily: e.target.value as FontFamily }))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-[#111827] dark:text-white"
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f.value} value={f.value}>{f.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Page Size
                  </label>
                  <select
                    value={design.pageSize}
                    onChange={(e) => setDesign((prev) => ({ ...prev, pageSize: e.target.value as PageSize }))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-[#111827] dark:text-white"
                  >
                    <option value="A4">A4 (210 × 297 mm)</option>
                    <option value="LETTER">US Letter (8.5 × 11 in)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(5)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#635BFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5249F5]"
                >
                  Continue to Export
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-200/70 dark:bg-slate-950 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-300/70 dark:border-slate-800 bg-white/80 dark:bg-[#0F172A]/80 px-4 py-2 text-xs">
              <span className="font-medium text-slate-600 dark:text-slate-300">
                {activeTemplate.name} · {design.pageSize}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
                  className="rounded border border-slate-300 dark:border-slate-700 px-2 py-0.5 font-mono"
                >
                  -
                </button>
                <span className="w-10 text-center font-mono tabular-nums">
                  {Math.round(previewZoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.min(1.0, Number((z + 0.1).toFixed(2))))}
                  className="rounded border border-slate-300 dark:border-slate-700 px-2 py-0.5 font-mono"
                >
                  +
                </button>
              </div>
            </div>
            <div className="overflow-auto p-6">
              <div className="flex justify-center">
                <div
                  style={{
                    transform: `scale(${previewZoom})`,
                    transformOrigin: 'top center',
                    marginBottom: `-${Math.round((1 - previewZoom) * 1000)}px`,
                  }}
                >
                  <div className="overflow-hidden rounded-sm shadow-xl">
                    <ResumeTemplateEngine
                      content={draftContent}
                      design={design}
                      sectionOrder={DEFAULT_SECTION_ORDER}
                      hiddenSections={[]}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* STEP 5: EXPORT UPDATED PDF & KEEP ORIGINAL SEPARATE               */}
      {/* ================================================================= */}
      {step === 5 && (
        <div className="mt-6 space-y-6 print-scroll-reset">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 print-scroll-reset">
            <div className="no-print lg:col-span-5 space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 space-y-4">
                <h2 className="text-base font-extrabold text-[#111827] dark:text-white">
                  Ready to Save &amp; Export
                </h2>
                <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                  <div className="flex justify-between">
                    <span>Resume Title</span>
                    <span className="font-semibold text-[#111827] dark:text-white">{resumeTitle}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Selected Template</span>
                    <span className="font-semibold text-[#111827] dark:text-white">{activeTemplate.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Page Format</span>
                    <span className="font-mono tabular-nums text-[#111827] dark:text-white">{design.pageSize}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Saved Versions</span>
                    <span className="font-mono tabular-nums text-[#111827] dark:text-white">
                      {versions.length + (draftDirtySinceSnapshot ? 1 : 0)} (Original preserved)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Completion Score</span>
                    <span className="font-mono tabular-nums text-[#0EA5A4] font-semibold">
                      {completionScore}%
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => onCompleteImport(buildFinalResumeRecord(), true)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#635BFF] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#5249F5]"
                  >
                    <Save className="h-4 w-4" />
                    Save &amp; Open in Live Editor
                  </button>

                  <button
                    type="button"
                    disabled={exportingPdf}
                    onClick={async () => {
                      setExportError(null);
                      setExportingPdf(true);
                      try {
                        await exportResumeAsPDF(design.pageSize, resumeTitle, printRef.current);
                      } catch (err: unknown) {
                        setExportError(err instanceof Error ? err.message : 'PDF export failed.');
                      } finally {
                        setExportingPdf(false);
                      }
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#111827] dark:bg-white px-4 py-2.5 text-xs font-semibold text-white dark:text-[#111827] hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-60"
                  >
                    {exportingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                    {exportingPdf ? 'Generating PDF…' : 'Download Updated Resume (PDF)'}
                  </button>

                  {exportError && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
                      {exportError}
                    </div>
                  )}

                  {originalFile && (
                    <button
                      type="button"
                      onClick={handleDownloadOriginal}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <FileText className="h-4 w-4 text-[#0EA5A4]" />
                      Download Original Uploaded ({originalFile.ext.toUpperCase()})
                    </button>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => exportResumePrintHTML(printRef.current, resumeTitle, design.pageSize)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <FileCode2 className="h-3.5 w-3.5" />
                      Print HTML
                    </button>
                    <button
                      type="button"
                      onClick={() => exportResumeAsJSON(buildFinalResumeRecord())}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      Backup JSON
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-[#111827] dark:hover:text-white"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Change Template
                  </button>
                  <button
                    type="button"
                    onClick={() => onCompleteImport(buildFinalResumeRecord(), false)}
                    className="text-xs font-semibold text-[#635BFF] hover:underline"
                  >
                    Save to Dashboard
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-200/70 dark:bg-slate-950 p-6 overflow-auto">
              <div className="flex justify-center">
                <div
                  className="print-zoom-wrapper"
                  style={{
                    transform: 'scale(0.62)',
                    transformOrigin: 'top center',
                    marginBottom: '-380px',
                  }}
                >
                  <div ref={printRef} className="print-only-container overflow-hidden rounded-sm shadow-xl">
                    <ResumeTemplateEngine
                      content={draftContent}
                      design={design}
                      sectionOrder={DEFAULT_SECTION_ORDER}
                      hiddenSections={[]}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Dedicated clean print surface fallback is handled via printRef above */}
        </div>
      )}
    </div>
  );
};
