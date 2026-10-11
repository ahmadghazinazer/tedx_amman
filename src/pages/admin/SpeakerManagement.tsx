import { adminFetch } from '../../utils/admin-fetch';
import { FormEvent, useCallback, useEffect, useState, useRef } from 'react';
import {
  Mic,
  ImagePlus,
  RefreshCw,
  Trash2,
  EyeOff,
  Eye,
  Edit3,
  Plus,
  Sliders,
  Sparkles,
  ExternalLink,
  Video,
  Globe,
  Tag,
  CheckCircle2,
  X,
  Layers,
  ZoomIn,
  Move,
  Loader2,
  Lock,
  PlayCircle
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useSiteSettings } from '../../context/SiteSettingsContext';
import PotentialSpeakersPanel from '../../components/admin/PotentialSpeakersPanel';
import SpeakerNominationsPanel from '../../components/admin/SpeakerNominationsPanel';

export interface SpeakerRecord {
  id: string;
  name: string;
  title: string;
  badge?: string;
  description?: string;
  edition_year: number;
  image_url: string;
  is_revealed: boolean;
  display_order: number;
  status: 'active' | 'hidden' | 'archived';
  talk_title?: string;
  talk_description?: string;
  talk_language?: string;
  talk_topic?: string;
  talk_tags?: string[];
  video_url?: string;
  website?: string;
  created_at?: string;
}

const supabaseUrl = String(import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');

import tedxXBackdropUrl from '../../assets/tedx_red_x_backdrop.jpg?optimized';

// ─── Studio Background Presets ──────────────────────────────────────────────
export type StudioBackground = 'tedx_geometric_x' | 'red_vignette' | 'amman_stage' | 'crimson_noir' | 'graphite' | 'original';

const BACKGROUND_PRESETS: Array<{ id: StudioBackground; name: string; desc: string; color: string }> = [
  { id: 'tedx_geometric_x', name: 'TEDx Geometric "X" Network', desc: 'Signature glowing 3D red X wireframe constellation (Official Keynote Backdrop)', color: 'from-red-600/30 to-black' },
  { id: 'red_vignette', name: 'TEDx Red Vignette', desc: 'Signature central crimson glow with dark vignette', color: 'from-[#e62b1e]/20 to-[#0a0a0c]' },
  { id: 'amman_stage', name: 'Amman Stage Ambient', desc: 'Warm atmospheric stage lighting & subtle depth', color: 'from-amber-600/20 via-red-900/30 to-[#050505]' },
  { id: 'crimson_noir', name: 'Crimson Noir Luxury', desc: 'Sleek dark onyx studio with sharp vertical red edge', color: 'from-red-950/40 to-black' },
  { id: 'graphite', name: 'Graphite Spotlight', desc: 'Neutral modern monochrome studio spotlight', color: 'from-zinc-700/20 to-[#09090b]' },
  { id: 'original', name: 'Original Upload', desc: 'Preserves raw uploaded background', color: 'from-zinc-800 to-zinc-900' },
];

// Target canvas dimensions for uniform speaker portraits
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 1000;

export default function SpeakerManagement() {
  const { token } = useAdminAuth();
  const { settings, refreshSettings } = useSiteSettings();
  const [speakers, setSpeakers] = useState<SpeakerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [updatingNominationStatus, setUpdatingNominationStatus] = useState(false);

  // Toggle Speaker Nominations intake status
  const toggleSpeakerNominations = async () => {
    const nextStatus = settings.statusSpeakerNominations === 'OPEN' ? 'CLOSED' : 'OPEN';
    setUpdatingNominationStatus(true);
    setError('');
    setMessage('');
    try {
      const res = await adminFetch('/.netlify/functions/site-settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          statusSpeakerNominations: nextStatus,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update speaker nominations status');
      }
      await refreshSettings(true);
      setMessage(`Speaker nominations are now ${nextStatus === 'OPEN' ? 'OPEN (Accepting Submissions)' : 'CLOSED (Locked)'}.`);
    } catch (err: any) {
      setError(err.message || 'Unable to update speaker nominations status.');
    } finally {
      setUpdatingNominationStatus(false);
    }
  };

  // Selected year filter
  const [selectedYear, setSelectedYear] = useState<number>(2027);

  // Form & Editing State
  const [editingSpeakerId, setEditingSpeakerId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [form, setForm] = useState<{
    name: string;
    title: string;
    badge: string;
    description: string;
    edition_year: number;
    is_revealed: boolean;
    status: 'active' | 'hidden' | 'archived';
    display_order: number;
    talk_title: string;
    talk_description: string;
    talk_language: string;
    talk_topic: string;
    talk_tags_str: string;
    video_url: string;
    website: string;
  }>({
    name: '',
    title: '',
    badge: 'Keynote Speaker',
    description: '',
    edition_year: 2027,
    is_revealed: true,
    status: 'active',
    display_order: 0,
    talk_title: '',
    talk_description: '',
    talk_language: 'Arabic',
    talk_topic: '',
    talk_tags_str: '',
    video_url: '',
    website: '',
  });

  // Canvas Studio State
  const [sourceImage, setSourceImage] = useState<HTMLImageElement | null>(null);
  const [cutoutImage, setCutoutImage] = useState<HTMLImageElement | null>(null);
  const [isRemovingBg, setIsRemovingBg] = useState(false);
  const [bgPreset, setBgPreset] = useState<StudioBackground>('tedx_geometric_x');
  const [zoom, setZoom] = useState<number>(1.0);
  const [panX, setPanX] = useState<number>(0);
  const [panY, setPanY] = useState<number>(0);
  const [glowIntensity, setGlowIntensity] = useState<number>(75);
  const [vignetteDarkness, setVignetteDarkness] = useState<number>(85);
  const [addWatermark, setAddWatermark] = useState<boolean>(true);

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tedxXImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const xImg = new Image();
    xImg.onload = () => {
      tedxXImgRef.current = xImg;
      if (sourceImage || cutoutImage) {
        renderCanvas();
      }
    };
    xImg.src = tedxXBackdropUrl;
  }, []);

  // ─── API Helper ─────────────────────────────────────────────────────────────
  const request = useCallback(
    async (init?: RequestInit) => {
      const response = await adminFetch('/.netlify/functions/admin-speakers', {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          ...(init?.headers || {}),
        },
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Unable to manage speakers.');
      return payload;
    },
    [token]
  );

  const loadSpeakers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await request({ method: 'GET' });
      setSpeakers(payload.speakers || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load speakers.');
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    loadSpeakers();
  }, [loadSpeakers]);

  // ─── Render Canvas Portrait ─────────────────────────────────────────────────
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;

    const activeImage = (bgPreset !== 'original' && cutoutImage) ? cutoutImage : (sourceImage || cutoutImage);

    // 1. Draw Branded Background
    if (bgPreset === 'tedx_geometric_x') {
      if (tedxXImgRef.current && tedxXImgRef.current.complete) {
        ctx.drawImage(tedxXImgRef.current, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      } else {
        ctx.fillStyle = '#08080a';
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      }
    } else if (bgPreset === 'red_vignette') {
      // Base dark charcoal
      ctx.fillStyle = '#0a0a0c';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Central Red Radial Glow
      const glowGrad = ctx.createRadialGradient(
        CANVAS_WIDTH * 0.5,
        CANVAS_HEIGHT * 0.45,
        40,
        CANVAS_WIDTH * 0.5,
        CANVAS_HEIGHT * 0.5,
        CANVAS_WIDTH * 0.65
      );
      const glowAlpha = (glowIntensity / 100) * 0.45;
      glowGrad.addColorStop(0, `rgba(230, 43, 30, ${glowAlpha})`);
      glowGrad.addColorStop(0.5, `rgba(160, 20, 10, ${glowAlpha * 0.5})`);
      glowGrad.addColorStop(1, 'rgba(10, 10, 12, 0)');
      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    } else if (bgPreset === 'amman_stage') {
      ctx.fillStyle = '#050507';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Stage gradient
      const stageGrad = ctx.createLinearGradient(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      stageGrad.addColorStop(0, 'rgba(217, 119, 6, 0.15)');
      stageGrad.addColorStop(0.5, 'rgba(230, 43, 30, 0.25)');
      stageGrad.addColorStop(1, '#050507');
      ctx.fillStyle = stageGrad;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    } else if (bgPreset === 'crimson_noir') {
      ctx.fillStyle = '#030304';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // Subtle vertical light beam
      const noirGrad = ctx.createLinearGradient(0, 0, CANVAS_WIDTH, 0);
      noirGrad.addColorStop(0, 'rgba(230, 43, 30, 0.12)');
      noirGrad.addColorStop(0.5, 'rgba(10, 10, 12, 0.05)');
      noirGrad.addColorStop(1, 'rgba(230, 43, 30, 0.18)');
      ctx.fillStyle = noirGrad;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    } else if (bgPreset === 'graphite') {
      const graphGrad = ctx.createRadialGradient(
        CANVAS_WIDTH * 0.5,
        CANVAS_HEIGHT * 0.4,
        50,
        CANVAS_WIDTH * 0.5,
        CANVAS_HEIGHT * 0.5,
        CANVAS_WIDTH * 0.7
      );
      graphGrad.addColorStop(0, '#27272a');
      graphGrad.addColorStop(1, '#09090b');
      ctx.fillStyle = graphGrad;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    } else {
      // Original
      ctx.fillStyle = '#111115';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }

    // 2. Draw Subject Image
    if (activeImage) {
      ctx.save();
      // Calculate aspect ratio covering
      const imgAspect = activeImage.width / activeImage.height;
      const targetAspect = CANVAS_WIDTH / CANVAS_HEIGHT;

      let drawWidth = CANVAS_WIDTH * zoom;
      let drawHeight = (CANVAS_WIDTH / imgAspect) * zoom;

      if (imgAspect < targetAspect) {
        drawHeight = CANVAS_HEIGHT * zoom;
        drawWidth = CANVAS_HEIGHT * imgAspect * zoom;
      }

      const drawX = (CANVAS_WIDTH - drawWidth) / 2 + panX;
      const drawY = (CANVAS_HEIGHT - drawHeight) / 2 + panY;

      ctx.drawImage(activeImage, drawX, drawY, drawWidth, drawHeight);
      ctx.restore();
    }

    // 3. Draw Edge Vignette
    if (vignetteDarkness > 0) {
      const vigGrad = ctx.createRadialGradient(
        CANVAS_WIDTH * 0.5,
        CANVAS_HEIGHT * 0.5,
        CANVAS_WIDTH * 0.35,
        CANVAS_WIDTH * 0.5,
        CANVAS_HEIGHT * 0.5,
        CANVAS_WIDTH * 0.75
      );
      const vAlpha = (vignetteDarkness / 100) * 0.85;
      vigGrad.addColorStop(0, 'rgba(0,0,0,0)');
      vigGrad.addColorStop(0.7, `rgba(0,0,0,${vAlpha * 0.4})`);
      vigGrad.addColorStop(1, `rgba(0,0,0,${vAlpha})`);
      ctx.fillStyle = vigGrad;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }

    // 4. Subtle Bottom Gradient Fade (for text contrast on cards)
    const bottomFade = ctx.createLinearGradient(0, CANVAS_HEIGHT * 0.7, 0, CANVAS_HEIGHT);
    bottomFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    bottomFade.addColorStop(1, 'rgba(0, 0, 0, 0.85)');
    ctx.fillStyle = bottomFade;
    ctx.fillRect(0, CANVAS_HEIGHT * 0.7, CANVAS_WIDTH, CANVAS_HEIGHT * 0.3);

    // 5. Watermark Badge (Optional)
    if (addWatermark) {
      ctx.save();
      ctx.font = 'bold 22px Inter, sans-serif';
      ctx.fillStyle = '#e62b1e';
      ctx.fillText('TEDx', 36, CANVAS_HEIGHT - 36);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('Amman', 96, CANVAS_HEIGHT - 36);
      ctx.restore();
    }

    // Export preview to Base64
    const dataUrl = canvas.toDataURL('image/webp', 0.88);
    setImageBase64(dataUrl);
    setImagePreview(dataUrl);
  }, [sourceImage, cutoutImage, bgPreset, zoom, panX, panY, glowIntensity, vignetteDarkness, addWatermark]);

  useEffect(() => {
    if (sourceImage || cutoutImage) {
      renderCanvas();
    }
  }, [renderCanvas, sourceImage, cutoutImage]);

  // ─── Perform AI Background Removal ──────────────────────────────────────────
  const performAiBackgroundRemoval = async (fileOrImage: Blob | HTMLImageElement) => {
    setIsRemovingBg(true);
    setError('');
    try {
      let imageBlob: Blob;
      if (fileOrImage instanceof HTMLImageElement) {
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = fileOrImage.naturalWidth || fileOrImage.width;
        tempCanvas.height = fileOrImage.naturalHeight || fileOrImage.height;
        const tempCtx = tempCanvas.getContext('2d');
        if (tempCtx) {
          tempCtx.drawImage(fileOrImage, 0, 0);
          imageBlob = await new Promise<Blob>((resolve) => tempCanvas.toBlob((b) => resolve(b!), 'image/png'));
        } else {
          throw new Error('Canvas not supported');
        }
      } else {
        imageBlob = fileOrImage;
      }

      const config = {
        publicPath: `${window.location.origin}/imgly-data/`,
        debug: false,
      };
      const { removeBackground } = await import('@imgly/background-removal');
      const resultBlob = await removeBackground(imageBlob, config);
      const cutoutUrl = URL.createObjectURL(resultBlob);
      const cutoutImg = new Image();
      cutoutImg.onload = () => {
        setCutoutImage(cutoutImg);
        setIsRemovingBg(false);
        setMessage('AI background removal completed! Uniform 3D Red X studio wallpaper applied.');
      };
      cutoutImg.src = cutoutUrl;
    } catch (err) {
      console.warn('AI Background Removal error:', err);
      setError('AI background removal could not process this image. You can still use zoom/pan.');
      setIsRemovingBg(false);
    }
  };

  // ─── Image Upload Handler ───────────────────────────────────────────────────
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file (JPEG, PNG, WebP).');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setError('Image must be less than 12MB.');
      return;
    }

    setError('');
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        setSourceImage(img);
        setZoom(1.0);
        setPanX(0);
        setPanY(0);
      };
      img.src = String(event.target?.result);
    };
    reader.readAsDataURL(file);
  };

  // ─── Reset Form ─────────────────────────────────────────────────────────────
  const resetForm = () => {
    setForm({
      name: '',
      title: '',
      badge: 'Keynote Speaker',
      description: '',
      edition_year: selectedYear,
      is_revealed: true,
      status: 'active',
      display_order: speakers.length + 1,
      talk_title: '',
      talk_description: '',
      talk_language: 'Arabic',
      talk_topic: '',
      talk_tags_str: '',
      video_url: '',
      website: '',
    });
    setEditingSpeakerId(null);
    setSourceImage(null);
    setImageBase64(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setIsFormOpen(false);
  };

  // ─── Open Edit Form ─────────────────────────────────────────────────────────
  const startEdit = (speaker: SpeakerRecord) => {
    setEditingSpeakerId(speaker.id);
    setForm({
      name: speaker.name,
      title: speaker.title,
      badge: speaker.badge || 'Keynote Speaker',
      description: speaker.description || '',
      edition_year: speaker.edition_year,
      is_revealed: speaker.is_revealed,
      status: speaker.status,
      display_order: speaker.display_order,
      talk_title: speaker.talk_title || '',
      talk_description: speaker.talk_description || '',
      talk_language: speaker.talk_language || 'Arabic',
      talk_topic: speaker.talk_topic || '',
      talk_tags_str: (speaker.talk_tags || []).join(', '),
      video_url: speaker.video_url || '',
      website: speaker.website || '',
    });

    const fullImageUrl = speaker.image_url.startsWith('http')
      ? speaker.image_url
      : `${supabaseUrl}/storage/v1/object/public${speaker.image_url}`;

    setImagePreview(fullImageUrl);
    setImageBase64(null);
    setSourceImage(null);
    setIsFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ─── Save Speaker (Create / Update) ─────────────────────────────────────────
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.title.trim()) {
      setError('Speaker name and professional title are required.');
      return;
    }
    if (!editingSpeakerId && !imageBase64 && !imagePreview) {
      setError('Please upload and style a speaker portrait photo.');
      return;
    }

    setError('');
    setMessage('');
    setWorking('Saving speaker profile...');

    const tags = form.talk_tags_str
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    try {
      if (editingSpeakerId) {
        // UPDATE
        const payload: any = {
          id: editingSpeakerId,
          name: form.name,
          title: form.title,
          badge: form.badge,
          description: form.description,
          edition_year: form.edition_year,
          is_revealed: form.is_revealed,
          status: form.status,
          display_order: form.display_order,
          talk_title: form.talk_title,
          talk_description: form.talk_description,
          talk_language: form.talk_language,
          talk_topic: form.talk_topic,
          talk_tags: tags,
          video_url: form.video_url,
          website: form.website,
        };

        if (imageBase64) {
          payload.imageBase64 = imageBase64;
        }

        await request({
          method: 'PUT',
          body: JSON.stringify(payload),
        });

        setMessage(`Updated speaker profile for "${form.name}" successfully.`);
      } else {
        // CREATE
        await request({
          method: 'POST',
          body: JSON.stringify({
            name: form.name,
            title: form.title,
            badge: form.badge,
            description: form.description,
            edition_year: form.edition_year,
            is_revealed: form.is_revealed,
            status: form.status,
            display_order: form.display_order,
            talk_title: form.talk_title,
            talk_description: form.talk_description,
            talk_language: form.talk_language,
            talk_topic: form.talk_topic,
            talk_tags: tags,
            video_url: form.video_url,
            website: form.website,
            imageBase64,
          }),
        });

        setMessage(`Speaker "${form.name}" created and added to the ${form.edition_year} lineup!`);
      }

      resetForm();
      await loadSpeakers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save speaker.');
    } finally {
      setWorking('');
    }
  };

  // ─── Toggle Reveal Status ───────────────────────────────────────────────────
  const toggleReveal = async (speaker: SpeakerRecord) => {
    setWorking(`Updating reveal status for ${speaker.name}...`);
    try {
      await request({
        method: 'PUT',
        body: JSON.stringify({
          id: speaker.id,
          action: 'toggle_reveal',
          is_revealed: !speaker.is_revealed,
        }),
      });
      await loadSpeakers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update reveal status.');
    } finally {
      setWorking('');
    }
  };

  // ─── Delete Speaker ─────────────────────────────────────────────────────────
  const deleteSpeaker = async (speaker: SpeakerRecord) => {
    if (!window.confirm(`Are you sure you want to permanently delete speaker "${speaker.name}"?`)) {
      return;
    }
    setWorking(`Deleting ${speaker.name}...`);
    try {
      await request({
        method: 'DELETE',
        body: JSON.stringify({ id: speaker.id }),
      });
      setMessage(`Deleted speaker "${speaker.name}".`);
      await loadSpeakers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete speaker.');
    } finally {
      setWorking('');
    }
  };

  const filteredSpeakers = speakers.filter((s) => s.edition_year === selectedYear);

  return (
    <div className="space-y-8 pb-16">
      <PotentialSpeakersPanel />
      {/* ─── Header & Top Actions ────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#111116] p-6 rounded-2xl border border-white/10 shadow-xl">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <span className="p-2 rounded-xl bg-ted-red/20 text-ted-red border border-ted-red/30">
              <Mic className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Confirmed Speaker Studio
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-gray-400">
            Curate and manage confirmed TEDxAmman speakers with the unified Canvas Portrait Studio.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Year selector */}
          <div className="flex items-center bg-black/40 border border-white/10 rounded-xl p-1 text-xs">
            {[2027, 2026, 2025].map((year) => (
              <button
                key={year}
                onClick={() => setSelectedYear(year)}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                  selectedYear === year
                    ? 'bg-ted-red text-white shadow-md'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {year}
              </button>
            ))}
          </div>

          <button
            onClick={() => {
              if (isFormOpen) resetForm();
              else {
                resetForm();
                setIsFormOpen(true);
              }
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-ted-red to-red-700 hover:from-red-600 hover:to-ted-red text-white font-bold text-xs uppercase tracking-wider transition-all shadow-lg shadow-ted-red/20 hover:scale-[1.02]"
          >
            {isFormOpen ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {isFormOpen ? 'Close Form' : 'Add New Speaker'}
          </button>
        </div>
      </div>

      {/* ─── Public Speaker Nominations Intake Control Bar ─────────────────── */}
      <div className={`p-5 rounded-2xl border transition-all duration-300 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl ${
        settings.statusSpeakerNominations === 'OPEN'
          ? 'bg-gradient-to-r from-emerald-950/40 via-zinc-900/90 to-zinc-950 border-emerald-500/30 shadow-emerald-950/20'
          : 'bg-gradient-to-r from-zinc-900/90 via-[#18181f] to-zinc-950 border-white/10'
      }`}>
        <div className="flex items-start sm:items-center gap-3.5">
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border transition-all ${
            settings.statusSpeakerNominations === 'OPEN'
              ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 shadow-lg shadow-emerald-500/10'
              : 'bg-zinc-800 text-zinc-400 border-zinc-700'
          }`}>
            {settings.statusSpeakerNominations === 'OPEN' ? (
              <CheckCircle2 className="w-6 h-6 animate-pulse" />
            ) : (
              <Lock className="w-5 h-5 text-amber-400" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-black text-white tracking-tight">
                Public Speaker Nominations Portal
              </h3>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                settings.statusSpeakerNominations === 'OPEN'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-sm'
                  : 'bg-red-500/15 text-red-400 border-red-500/30'
              }`}>
                {settings.statusSpeakerNominations === 'OPEN' ? '🟢 OPEN — Accepting Submissions' : '🔒 CLOSED — Locked'}
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              {settings.statusSpeakerNominations === 'OPEN'
                ? 'The public nomination form is LIVE at /nominate and actively receiving speaker applications.'
                : 'The /nominate page is currently LOCKED with the "Nominations are Closed" message.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-auto">
          <a
            href="/nominate"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white text-xs font-bold border border-white/10 transition-colors"
            title="Preview public /nominate page in new tab"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Preview /nominate</span>
          </a>

          <button
            type="button"
            onClick={toggleSpeakerNominations}
            disabled={updatingNominationStatus}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all duration-200 shadow-md ${
              settings.statusSpeakerNominations === 'OPEN'
                ? 'bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-red-300 hover:text-white'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-900/30 hover:scale-[1.02]'
            } disabled:opacity-50`}
          >
            {updatingNominationStatus ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Updating...</span>
              </>
            ) : settings.statusSpeakerNominations === 'OPEN' ? (
              <>
                <Lock className="w-3.5 h-3.5" />
                <span>Disable / Close Nominations</span>
              </>
            ) : (
              <>
                <PlayCircle className="w-3.5 h-3.5" />
                <span>Enable / Open Nominations</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* ─── Alerts & Messages ───────────────────────────────────────────── */}
      {message && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm font-medium">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm font-medium">
          {error}
        </div>
      )}

      <SpeakerNominationsPanel token={token} />

      {/* ─── Add / Edit Speaker Form with Studio ─────────────────────────── */}
      {isFormOpen && (
        <form onSubmit={handleSubmit} className="bg-[#111116] rounded-2xl border border-white/10 p-6 sm:p-8 space-y-8 shadow-2xl">
          <div className="border-b border-white/10 pb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-ted-red" />
                {editingSpeakerId ? `Edit Speaker Profile: ${form.name}` : `Add New Speaker (${form.edition_year})`}
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                Upload raw photo to automatically style with the uniform TEDx background and dimensions.
              </p>
            </div>
            <button
              type="button"
              onClick={resetForm}
              className="text-gray-400 hover:text-white p-2 rounded-lg hover:bg-white/5"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* ── Left Column: Canvas Portrait Studio (5 cols) ── */}
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-300 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-ted-red" />
                  1. Canvas Portrait Studio (800 × 1000 Uniform Ratio)
                </label>
                <p className="text-[11px] text-gray-400">
                  Select a stylized background preset and adjust zoom/pan to center the speaker.
                </p>
              </div>

              {/* Hidden Working Canvas */}
              <canvas ref={canvasRef} className="hidden" />

              {/* Canvas Live Preview Frame */}
              <div className="relative aspect-[4/5] w-full max-w-[340px] mx-auto rounded-2xl overflow-hidden border-2 border-white/20 bg-black/60 shadow-2xl flex items-center justify-center group">
                {imagePreview ? (
                  <img
                    src={imagePreview}
                    alt="Speaker preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-center p-6 text-gray-500">
                    <ImagePlus className="w-12 h-12 mb-2 stroke-[1.5] text-gray-600" />
                    <span className="text-xs font-semibold text-gray-400">No Photo Selected</span>
                    <span className="text-[11px] text-gray-600 mt-1">Upload a photo below to generate branded portrait</span>
                  </div>
                )}

                {/* Badge Overlay Tag in Preview */}
                {form.badge && (
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-ted-red/90 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-md backdrop-blur-sm">
                    {form.badge}
                  </div>
                )}
              </div>

              {/* Upload Button */}
              <div>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  id="speaker-photo-upload"
                />
                <label
                  htmlFor="speaker-photo-upload"
                  className="w-full py-3 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-all hover:border-ted-red/50"
                >
                  <ImagePlus className="w-4 h-4 text-ted-red" />
                  {sourceImage ? 'Replace Source Image' : 'Upload Speaker Image'}
                </label>
              </div>

              {/* Studio Adjustments Panel (Active when source image loaded) */}
              {sourceImage && (
                <div className="p-4 rounded-xl bg-black/40 border border-white/10 space-y-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-white border-b border-white/10 pb-2">
                    <Layers className="w-4 h-4 text-ted-red" />
                    Studio Style & Alignment
                  </div>

                  {/* Preset Selector */}
                  <div>
                    <label className="text-[11px] font-semibold text-gray-400 block mb-1.5">
                      Background Style:
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {BACKGROUND_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setBgPreset(preset.id)}
                          className={`p-2 rounded-lg border text-left text-[11px] transition-all flex flex-col justify-between ${
                            bgPreset === preset.id
                              ? 'bg-white/15 border-ted-red text-white font-bold'
                              : 'bg-white/5 border-white/10 text-gray-400 hover:text-gray-200'
                          }`}
                        >
                          <span>{preset.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Zoom Slider */}
                  <div>
                    <div className="flex justify-between text-[11px] text-gray-400 mb-1">
                      <span className="flex items-center gap-1"><ZoomIn className="w-3 h-3" /> Zoom / Scale:</span>
                      <span className="font-mono text-white">{zoom.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min="0.5"
                      max="2.5"
                      step="0.05"
                      value={zoom}
                      onChange={(e) => setZoom(parseFloat(e.target.value))}
                      className="w-full accent-ted-red"
                    />
                  </div>

                  {/* Pan X Slider */}
                  <div>
                    <div className="flex justify-between text-[11px] text-gray-400 mb-1">
                      <span className="flex items-center gap-1"><Move className="w-3 h-3" /> Horizontal Offset (X):</span>
                      <span className="font-mono text-white">{panX}px</span>
                    </div>
                    <input
                      type="range"
                      min="-300"
                      max="300"
                      step="5"
                      value={panX}
                      onChange={(e) => setPanX(parseInt(e.target.value, 10))}
                      className="w-full accent-ted-red"
                    />
                  </div>

                  {/* Pan Y Slider */}
                  <div>
                    <div className="flex justify-between text-[11px] text-gray-400 mb-1">
                      <span className="flex items-center gap-1"><Move className="w-3 h-3" /> Vertical Offset (Y):</span>
                      <span className="font-mono text-white">{panY}px</span>
                    </div>
                    <input
                      type="range"
                      min="-300"
                      max="300"
                      step="5"
                      value={panY}
                      onChange={(e) => setPanY(parseInt(e.target.value, 10))}
                      className="w-full accent-ted-red"
                    />
                  </div>

                  {/* Watermark Toggle */}
                  <div className="flex items-center justify-between pt-1 border-t border-white/10">
                    <span className="text-[11px] text-gray-300">Add TEDxAmman Watermark:</span>
                    <input
                      type="checkbox"
                      checked={addWatermark}
                      onChange={(e) => setAddWatermark(e.target.checked)}
                      className="accent-ted-red w-4 h-4 cursor-pointer"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* ── Right Column: Speaker Details & Talk Info (7 cols) ── */}
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-300 border-b border-white/10 pb-2">
                  2. Speaker Profile Information
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Name */}
                  <div>
                    <label className="text-xs font-semibold text-gray-300 block mb-1">
                      Speaker Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Ahmad Al-Nazer"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-500 text-sm focus:outline-none focus:border-ted-red"
                    />
                  </div>

                  {/* Badge */}
                  <div>
                    <label className="text-xs font-semibold text-gray-300 block mb-1">
                      Badge Label
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. AI Pioneer, Keynote Speaker"
                      value={form.badge}
                      onChange={(e) => setForm({ ...form, badge: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-500 text-sm focus:outline-none focus:border-ted-red"
                    />
                  </div>
                </div>

                {/* Professional Title */}
                <div>
                  <label className="text-xs font-semibold text-gray-300 block mb-1">
                    Professional Title / Subtitle *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. CEO at The Content Factory | Tech Visionary"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-500 text-sm focus:outline-none focus:border-ted-red"
                  />
                </div>

                {/* Biography */}
                <div>
                  <label className="text-xs font-semibold text-gray-300 block mb-1">
                    Full Biography & Background
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Describe their journey, achievements, and impact..."
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-500 text-sm focus:outline-none focus:border-ted-red resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Edition Year */}
                  <div>
                    <label className="text-xs font-semibold text-gray-300 block mb-1">
                      Edition Year
                    </label>
                    <select
                      value={form.edition_year}
                      onChange={(e) => setForm({ ...form, edition_year: parseInt(e.target.value, 10) })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-ted-red"
                    >
                      <option value={2027} className="bg-zinc-900">2027 Edition</option>
                      <option value={2026} className="bg-zinc-900">2026 Edition</option>
                      <option value={2025} className="bg-zinc-900">2025 Edition</option>
                    </select>
                  </div>

                  {/* Reveal Mode */}
                  <div>
                    <label className="text-xs font-semibold text-gray-300 block mb-1">
                      Public Reveal Mode
                    </label>
                    <select
                      value={form.is_revealed ? 'revealed' : 'silhouette'}
                      onChange={(e) => setForm({ ...form, is_revealed: e.target.value === 'revealed' })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-ted-red"
                    >
                      <option value="revealed" className="bg-zinc-900">✨ Revealed (Visible)</option>
                      <option value="silhouette" className="bg-zinc-900">❓ Silhouette Teaser</option>
                    </select>
                  </div>

                  {/* Display Order */}
                  <div>
                    <label className="text-xs font-semibold text-gray-300 block mb-1">
                      Display Order #
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={form.display_order}
                      onChange={(e) => setForm({ ...form, display_order: parseInt(e.target.value, 10) || 0 })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-ted-red"
                    />
                  </div>
                </div>
              </div>

              {/* ── Talk & Media Information ── */}
              <div className="space-y-4 pt-4 border-t border-white/10">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-300 border-b border-white/10 pb-2">
                  3. Talk Synopsis & Links (Optional)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Talk Title */}
                  <div>
                    <label className="text-xs font-semibold text-gray-300 block mb-1">
                      Talk Title
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. How I Learned to Defeat My Ego"
                      value={form.talk_title}
                      onChange={(e) => setForm({ ...form, talk_title: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-500 text-sm focus:outline-none focus:border-ted-red"
                    />
                  </div>

                  {/* Talk Language & Topic */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs font-semibold text-gray-300 block mb-1">
                        Language
                      </label>
                      <select
                        value={form.talk_language}
                        onChange={(e) => setForm({ ...form, talk_language: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-ted-red"
                      >
                        <option value="Arabic" className="bg-zinc-900">Arabic</option>
                        <option value="English" className="bg-zinc-900">English</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-gray-300 block mb-1">
                        Topic
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Technology"
                        value={form.talk_topic}
                        onChange={(e) => setForm({ ...form, talk_topic: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-500 text-sm focus:outline-none focus:border-ted-red"
                      />
                    </div>
                  </div>
                </div>

                {/* Talk Description */}
                <div>
                  <label className="text-xs font-semibold text-gray-300 block mb-1">
                    Talk Description
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Short synopsis of the talk idea..."
                    value={form.talk_description}
                    onChange={(e) => setForm({ ...form, talk_description: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-500 text-sm focus:outline-none focus:border-ted-red resize-none"
                  />
                </div>

                {/* Tags */}
                <div>
                  <label className="text-xs font-semibold text-gray-300 block mb-1 flex items-center gap-1">
                    <Tag className="w-3 h-3 text-ted-red" />
                    Tags (Comma-separated)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Innovation, AI, Future, Entrepreneurship"
                    value={form.talk_tags_str}
                    onChange={(e) => setForm({ ...form, talk_tags_str: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-500 text-sm focus:outline-none focus:border-ted-red"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Video URL */}
                  <div>
                    <label className="text-xs font-semibold text-gray-300 block mb-1 flex items-center gap-1">
                      <Video className="w-3 h-3 text-ted-red" />
                      YouTube / Video URL
                    </label>
                    <input
                      type="url"
                      placeholder="https://youtu.be/..."
                      value={form.video_url}
                      onChange={(e) => setForm({ ...form, video_url: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-500 text-sm focus:outline-none focus:border-ted-red"
                    />
                  </div>

                  {/* Website / LinkedIn */}
                  <div>
                    <label className="text-xs font-semibold text-gray-300 block mb-1 flex items-center gap-1">
                      <Globe className="w-3 h-3 text-ted-red" />
                      Website / LinkedIn / Social URL
                    </label>
                    <input
                      type="url"
                      placeholder="https://..."
                      value={form.website}
                      onChange={(e) => setForm({ ...form, website: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-500 text-sm focus:outline-none focus:border-ted-red"
                    />
                  </div>
                </div>
              </div>

              {/* ── Submit & Cancel Actions ── */}
              <div className="flex items-center justify-end gap-3 pt-6 border-t border-white/10">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-bold tracking-wider uppercase transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={Boolean(working)}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-ted-red to-red-700 hover:from-red-600 hover:to-ted-red text-white text-xs font-bold tracking-wider uppercase transition-all shadow-lg shadow-ted-red/20 disabled:opacity-50"
                >
                  {working || (editingSpeakerId ? 'Save Changes' : 'Publish Speaker')}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* ─── Speakers Roster Grid ────────────────────────────────────────── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-gray-300 flex items-center gap-2">
            <Mic className="w-4 h-4 text-ted-red" />
            {selectedYear} Speaker Lineup ({filteredSpeakers.length} Speakers)
          </h2>
          <button
            onClick={loadSpeakers}
            className="text-xs text-gray-400 hover:text-white flex items-center gap-1.5 p-1.5 rounded-lg hover:bg-white/5"
            title="Refresh Speakers List"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="p-12 text-center text-gray-500 bg-[#111116] rounded-2xl border border-white/10">
            <RefreshCw className="w-8 h-8 mx-auto animate-spin mb-3 text-ted-red" />
            <p className="text-sm">Loading {selectedYear} speakers...</p>
          </div>
        ) : filteredSpeakers.length === 0 ? (
          <div className="p-12 text-center bg-[#111116] rounded-2xl border border-white/10 space-y-3">
            <Mic className="w-12 h-12 mx-auto text-gray-600" />
            <h3 className="text-base font-bold text-white">No Speakers Added for {selectedYear} Yet</h3>
            <p className="text-xs text-gray-400 max-w-sm mx-auto">
              Click the "Add New Speaker" button above to add your first {selectedYear} speaker with a custom portrait!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredSpeakers.map((speaker) => {
              const fullImage = speaker.image_url.startsWith('http')
                ? speaker.image_url
                : `${supabaseUrl}/storage/v1/object/public${speaker.image_url}`;

              return (
                <div
                  key={speaker.id}
                  className="bg-[#111116] rounded-2xl border border-white/10 overflow-hidden flex flex-col justify-between hover:border-white/20 transition-all shadow-lg group"
                >
                  {/* Portrait & Badges */}
                  <div className="relative aspect-[4/5] bg-black/50 overflow-hidden">
                    <img
                      src={fullImage}
                      alt={speaker.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />

                    {/* Top Badges */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
                      {speaker.badge ? (
                        <span className="px-2.5 py-1 rounded-full bg-ted-red text-white text-[10px] font-extrabold uppercase tracking-wider shadow-md">
                          {speaker.badge}
                        </span>
                      ) : <span />}

                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-md backdrop-blur-md ${
                          speaker.is_revealed
                            ? 'bg-emerald-500/90 text-white'
                            : 'bg-amber-500/90 text-black'
                        }`}
                      >
                        {speaker.is_revealed ? '✨ Revealed' : '❓ Teaser'}
                      </span>
                    </div>

                    {/* Bottom Info Bar */}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent p-4">
                      <h3 className="text-base font-black text-white leading-snug">
                        {speaker.name}
                      </h3>
                      <p className="text-xs text-gray-300 line-clamp-1 mt-0.5 font-medium">
                        {speaker.title}
                      </p>
                    </div>
                  </div>

                  {/* Card Body & Actions */}
                  <div className="p-4 space-y-3 bg-[#111116]">
                    {speaker.talk_title && (
                      <div className="text-xs text-gray-400 line-clamp-1">
                        <strong className="text-white">🎤 Talk:</strong> {speaker.talk_title}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                      {/* Reveal Toggle Switch */}
                      <button
                        onClick={() => toggleReveal(speaker)}
                        disabled={Boolean(working)}
                        className={`flex items-center gap-1.5 font-bold transition-colors ${
                          speaker.is_revealed
                            ? 'text-emerald-400 hover:text-emerald-300'
                            : 'text-amber-400 hover:text-amber-300'
                        }`}
                        title="Toggle Revealed vs Silhouette Mode"
                      >
                        {speaker.is_revealed ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        {speaker.is_revealed ? 'Public' : 'Hidden'}
                      </button>

                      {/* Edit / Delete Buttons */}
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => startEdit(speaker)}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white transition-colors"
                          title="Edit Speaker"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => deleteSpeaker(speaker)}
                          className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 hover:text-red-300 transition-colors"
                          title="Delete Speaker"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
