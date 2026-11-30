import { usePortraitCutout } from '../../utils/portrait-cutout';
import { adminFetch } from '../../utils/admin-fetch';
import { FormEvent, useCallback, useEffect, useState, useRef } from 'react';
import {
  Contact,
  ImagePlus,
  RefreshCw,
  Trash2,
  EyeOff,
  Eye,
  Edit3,
  Plus,
  CheckCircle2,
  X,
  Mail,
  Shield,
  Layers,
  Sparkles,
  GitFork,
  UserCheck,
  ZoomIn,
  Move,
  Wand2,
  Loader2
} from 'lucide-react';
import { FiLinkedin, FiGithub } from 'react-icons/fi';
import { useAdminAuth } from '../../context/AdminAuthContext';
import tedxXBackdropUrl from '../../assets/tedx_red_x_backdrop.jpg?optimized';

interface TeamMemberLink {
  icon: string;
  href: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  tier: number;
  image_url: string;
  status: string;
  bio?: string;
  links?: TeamMemberLink[];
  reports_to_id?: string | null;
  tier_title?: string | null;
  department?: string | null;
  created_at?: string;
  updated_at?: string;
}

const supabaseUrl = String(import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');

// ─── Studio Style Modes ─────────────────────────────────────────────────────
export type StudioStyleMode = 'tedx_x_constellation' | 'red_vignette' | 'amman_stage' | 'crimson_noir' | 'clean_portrait';

const STUDIO_MODES: Array<{ id: StudioStyleMode; name: string; desc: string }> = [
  {
    id: 'tedx_x_constellation',
    name: 'TEDx Red "X" Constellation',
    desc: 'Signature glowing 3D red X wireframe backdrop with cinematic stage lighting',
  },
  {
    id: 'red_vignette',
    name: 'TEDx Crimson Spotlight',
    desc: 'Deep black studio with a glowing central red ambient spotlight and vignette',
  },
  {
    id: 'amman_stage',
    name: 'Amman Stage Ambient',
    desc: 'Warm golden & crimson stage lighting inspired by the Roman Theatre',
  },
  {
    id: 'crimson_noir',
    name: 'Crimson Noir Luxury',
    desc: 'Ultra-modern onyx black studio with subtle red side accents',
  },
  {
    id: 'clean_portrait',
    name: 'Clean Original Studio',
    desc: 'Crisp subject presentation with professional bottom gradient & watermark',
  },
];

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 1000;

export default function TeamManagement() {
  const { token } = useAdminAuth();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'tree'>('cards');

  // Form & Editing State
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const editedMember = useRef<TeamMember | null>(null);
  const portraitEdited = useRef(false);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [form, setForm] = useState({
    name: '',
    role: '',
    tier: 1,
    status: 'active',
    reports_to_id: '',
    tier_title: '',
    department: '',
    bio: '',
    ted: '',
    linkedin: '',
    email: '',
    github: '',
    website: '',
  });

  // Canvas Studio State
  const [rawImage, setRawImage] = useState<HTMLImageElement | null>(null);
  const { cutoutImage, processing: isProcessingAi, clear: clearPortrait, select: selectPortrait } = usePortraitCutout(setMessage, setError);
  const [studioMode, setStudioMode] = useState<StudioStyleMode>('tedx_x_constellation');
  const [zoom, setZoom] = useState<number>(1.0);
  const [panX, setPanX] = useState<number>(0);
  const [panY, setPanY] = useState<number>(0);
  const [vignetteDarkness, setVignetteDarkness] = useState<number>(85);
  const [addWatermark, setAddWatermark] = useState<boolean>(true);

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tedxXImgRef = useRef<HTMLImageElement | null>(null);

  // Pre-load the official 3D Geometric X Constellation backdrop
  useEffect(() => {
    const xImg = new Image();
    xImg.onload = () => {
      tedxXImgRef.current = xImg;
      if (rawImage || cutoutImage) {
        renderCanvas();
      }
    };
    xImg.src = tedxXBackdropUrl;
  }, []);

  // ─── API Helper ─────────────────────────────────────────────────────────────
  const request = useCallback(
    async (init?: RequestInit) => {
      const response = await adminFetch('/.netlify/functions/admin-team', {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          ...(init?.headers || {}),
        },
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'Unable to manage team.');
      return payload;
    },
    [token]
  );

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await request({ method: 'GET' });
      setMembers(payload.team || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load team.');
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  // ─── Render Canvas Portrait ─────────────────────────────────────────────────
  const renderCanvas = useCallback(() => {
    if (editedMember.current && !portraitEdited.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;

    const activeSubject = (studioMode !== 'clean_portrait' && cutoutImage)
      ? cutoutImage
      : rawImage;

    // 1. Draw Background
    if (studioMode === 'tedx_x_constellation') {
      if (tedxXImgRef.current && tedxXImgRef.current.complete) {
        ctx.drawImage(tedxXImgRef.current, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      } else {
        ctx.fillStyle = '#08080a';
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      }
    } else if (studioMode === 'red_vignette') {
      ctx.fillStyle = '#08080a';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      const glowGrad = ctx.createRadialGradient(
        CANVAS_WIDTH * 0.5,
        CANVAS_HEIGHT * 0.45,
        50,
        CANVAS_WIDTH * 0.5,
        CANVAS_HEIGHT * 0.5,
        CANVAS_WIDTH * 0.7
      );
      glowGrad.addColorStop(0, 'rgba(230, 43, 30, 0.48)');
      glowGrad.addColorStop(0.5, 'rgba(160, 20, 10, 0.28)');
      glowGrad.addColorStop(1, 'rgba(8, 8, 10, 0)');
      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    } else if (studioMode === 'amman_stage') {
      ctx.fillStyle = '#050507';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      const stageGrad = ctx.createLinearGradient(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      stageGrad.addColorStop(0, 'rgba(217, 119, 6, 0.2)');
      stageGrad.addColorStop(0.5, 'rgba(230, 43, 30, 0.3)');
      stageGrad.addColorStop(1, '#050507');
      ctx.fillStyle = stageGrad;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    } else if (studioMode === 'crimson_noir') {
      ctx.fillStyle = '#030304';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      const noirGrad = ctx.createLinearGradient(0, 0, CANVAS_WIDTH, 0);
      noirGrad.addColorStop(0, 'rgba(230, 43, 30, 0.16)');
      noirGrad.addColorStop(0.5, 'rgba(10, 10, 12, 0.05)');
      noirGrad.addColorStop(1, 'rgba(230, 43, 30, 0.24)');
      ctx.fillStyle = noirGrad;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    } else {
      ctx.fillStyle = '#0d0d12';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }

    // 2. Draw Subject Image (Isolated Cutout or Raw with Zoom & Pan)
    if (activeSubject) {
      ctx.save();
      const sWidth = activeSubject.naturalWidth || activeSubject.width;
      const sHeight = activeSubject.naturalHeight || activeSubject.height;
      const imgAspect = sWidth / sHeight;
      const targetAspect = CANVAS_WIDTH / CANVAS_HEIGHT;

      let drawWidth = CANVAS_WIDTH * zoom;
      let drawHeight = (CANVAS_WIDTH / imgAspect) * zoom;

      if (imgAspect < targetAspect) {
        drawHeight = CANVAS_HEIGHT * zoom;
        drawWidth = CANVAS_HEIGHT * imgAspect * zoom;
      }

      const drawX = (CANVAS_WIDTH - drawWidth) / 2 + panX;
      const drawY = (CANVAS_HEIGHT - drawHeight) / 2 + panY;

      ctx.drawImage(activeSubject, drawX, drawY, drawWidth, drawHeight);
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

    // 4. Subtle Bottom Gradient Fade
    const bottomFade = ctx.createLinearGradient(0, CANVAS_HEIGHT * 0.72, 0, CANVAS_HEIGHT);
    bottomFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    bottomFade.addColorStop(1, 'rgba(0, 0, 0, 0.88)');
    ctx.fillStyle = bottomFade;
    ctx.fillRect(0, CANVAS_HEIGHT * 0.72, CANVAS_WIDTH, CANVAS_HEIGHT * 0.28);

    // 5. Watermark Badge
    if (addWatermark) {
      ctx.save();
      ctx.font = 'bold 22px Inter, sans-serif';
      ctx.fillStyle = '#e62b1e';
      ctx.fillText('TEDx', 36, CANVAS_HEIGHT - 36);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('Amman', 96, CANVAS_HEIGHT - 36);
      ctx.restore();
    }

    const dataUrl = canvas.toDataURL('image/webp', 0.92);
    setImageBase64(dataUrl);
    setImagePreview(dataUrl);
  }, [rawImage, cutoutImage, studioMode, zoom, panX, panY, vignetteDarkness, addWatermark]);

  useEffect(() => {
    if (rawImage || cutoutImage) {
      renderCanvas();
    }
  }, [renderCanvas, rawImage, cutoutImage]);

  // ─── Handle Image File Upload ───────────────────────────────────────────────
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file (JPEG, PNG, WebP).');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError('Image must be less than 20MB.');
      return;
    }

    setError('');
    setMessage('');

    portraitEdited.current = true;
    setRawImage(null);
    setImagePreview(null);
    setImageBase64(null);
    void selectPortrait(file, image => {
      setRawImage(image);
      setZoom(1.0);
      setPanX(0);
      setPanY(0);
    });
  };

  // ─── Reset Form ─────────────────────────────────────────────────────────────
  const resetForm = () => {
    setForm({
      name: '',
      role: '',
      tier: 1,
      status: 'active',
      reports_to_id: '',
      tier_title: '',
      department: '',
      bio: '',
      ted: '',
      linkedin: '',
      email: '',
      github: '',
      website: '',
    });
    editedMember.current = null;
    portraitEdited.current = false;
    setEditingMemberId(null);
    setRawImage(null);
    clearPortrait();
    setImageBase64(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setIsFormOpen(false);
  };

  // ─── Start Edit ─────────────────────────────────────────────────────────────
  const startEdit = (member: TeamMember) => {
    editedMember.current = member;
    portraitEdited.current = false;
    setEditingMemberId(member.id);

    const getLink = (iconName: string) => {
      const found = (member.links || []).find((l) => l.icon.toLowerCase() === iconName);
      if (!found) return '';
      return found.href.replace(/^mailto:/i, '');
    };

    const reportsTo = member.reports_to_id || (member.links || []).find((l) => l.icon === 'reports_to')?.href || '';

    setForm({
      name: member.name,
      role: member.role,
      tier: member.tier,
      status: member.status,
      reports_to_id: reportsTo,
      tier_title: member.tier_title || '',
      department: member.department || '',
      bio: member.bio || '',
      ted: getLink('ted'),
      linkedin: getLink('linkedin'),
      email: getLink('mail') || getLink('email'),
      github: getLink('github'),
      website: getLink('globe') || getLink('website'),
    });

    const fullImageUrl = member.image_url.startsWith('http')
      ? member.image_url
      : `${supabaseUrl}/storage/v1/object/public${member.image_url}`;

    setImagePreview(fullImageUrl);
    setImageBase64(null);
    setRawImage(null);
    clearPortrait();

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (editedMember.current?.id === member.id && !portraitEdited.current) setRawImage(img);
    };
    img.src = fullImageUrl;

    setIsFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ─── Save Member ────────────────────────────────────────────────────
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.role.trim()) {
      setError('Member name and public role are required.');
      return;
    }
    if (!editingMemberId && !imageBase64 && !imagePreview) {
      setError('Please upload and style a member photo.');
      return;
    }

    setError('');
    setMessage('');
    setWorking('Saving team member...');

    const knownIcons = ['ted', 'linkedin', 'mail', 'email', 'github', 'globe', 'website', 'reports_to'];
    const links = (editedMember.current?.links || []).filter(link => !knownIcons.includes(link.icon.toLowerCase()));
    if (form.ted.trim()) links.push({ icon: 'ted', href: form.ted.trim() });
    if (form.linkedin.trim()) links.push({ icon: 'linkedin', href: form.linkedin.trim() });
    if (form.email.trim()) links.push({ icon: 'mail', href: form.email.trim().startsWith('mailto:') ? form.email.trim() : `mailto:${form.email.trim()}` });
    if (form.github.trim()) links.push({ icon: 'github', href: form.github.trim() });
    if (form.website.trim()) links.push({ icon: 'globe', href: form.website.trim() });
    if (form.reports_to_id.trim()) links.push({ icon: 'reports_to', href: form.reports_to_id.trim() });

    try {
      if (editingMemberId) {
        const payload: any = {
          id: editingMemberId,
          action: 'update_details',
          expectedUpdatedAt: editedMember.current?.updated_at,
          tedProfile: form.ted.trim(),
          name: form.name.trim(),
          role: form.role.trim(),
          tier: Number(form.tier),
          status: form.status,
          reports_to_id: form.reports_to_id.trim() || null,
          tier_title: form.tier_title.trim() || null,
          department: form.department.trim() || null,
          bio: form.bio.trim(),
          links,
        };

        if (imageBase64) {
          payload.imageBase64 = imageBase64;
        }

        await request({
          method: 'PUT',
          body: JSON.stringify(payload),
        });

        setMessage(`Updated team member "${form.name}" successfully.`);
      } else {
        await request({
          method: 'POST',
          body: JSON.stringify({
            name: form.name.trim(),
            role: form.role.trim(),
            tier: Number(form.tier),
            status: form.status,
            reports_to_id: form.reports_to_id.trim() || null,
            tier_title: form.tier_title.trim() || null,
            department: form.department.trim() || null,
            bio: form.bio.trim(),
            links,
            tedProfile: form.ted.trim(),
            imageBase64,
          }),
        });

        setMessage(`Team member "${form.name}" added to the hierarchy.`);
      }

      resetForm();
      await loadMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save team member.');
    } finally {
      setWorking('');
    }
  };

  // ─── Toggle Status ──────────────────────────────────────────────────
  const toggleStatus = async (member: TeamMember) => {
    setWorking(`Updating ${member.name}...`);
    try {
      await request({
        method: 'PUT',
        body: JSON.stringify({
          id: member.id,
          action: 'set_status',
          expectedUpdatedAt: member.updated_at,
          status: member.status === 'active' ? 'hidden' : 'active',
        }),
      });
      await loadMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    } finally {
      setWorking('');
    }
  };

  // ─── Delete Member ──────────────────────────────────────────────────
  const deleteMember = async (member: TeamMember) => {
    if (!window.confirm(`Are you sure you want to permanently delete "${member.name}"?`)) {
      return;
    }
    setWorking(`Deleting ${member.name}...`);
    try {
      await request({
        method: 'DELETE',
        body: JSON.stringify({ id: member.id, expectedUpdatedAt: member.updated_at }),
      });
      setMessage(`Deleted member "${member.name}".`);
      await loadMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete member.');
    } finally {
      setWorking('');
    }
  };

  const getTierBadge = (tier: number) => {
    if (tier === 0) return { label: 'Founder & Director', color: 'bg-ted-red text-white' };
    if (tier === 1) return { label: 'Executive Leadership', color: 'bg-amber-500/20 text-amber-300 border border-amber-500/30' };
    if (tier === 2) return { label: 'Department Leader', color: 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30' };
    if (tier === 3) return { label: 'Sub-Lead / Specialist', color: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' };
    return { label: `Tier ${tier}`, color: 'bg-zinc-700/50 text-zinc-300' };
  };

  const getLeaderName = (reportsToId?: string | null, links?: TeamMemberLink[]) => {
    const id = reportsToId || links?.find((l) => l.icon === 'reports_to')?.href;
    if (!id) return null;
    const found = members.find((m) => m.id === id);
    return found ? found.name : null;
  };

  return (
    <div className="space-y-8 pb-16">
      {/* ─── Header & Actions ────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#111116] p-6 rounded-2xl border border-white/10 shadow-xl">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <span className="p-2 rounded-xl bg-ted-red/20 text-ted-red border border-ted-red/30">
              <Contact className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Team Hierarchy & AI Studio
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-gray-400">
            One-click AI Neural Subject Cutout, 3D Red "X" Constellation backdrop, and nested hierarchy for TEDxAmman.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center bg-black/40 border border-white/10 rounded-xl p-1 text-xs">
            <button
              onClick={() => setViewMode('cards')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                viewMode === 'cards' ? 'bg-ted-red text-white shadow-md' : 'text-gray-400 hover:text-white'
              }`}
            >
              Cards Grid
            </button>
            <button
              onClick={() => setViewMode('tree')}
              className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all ${
                viewMode === 'tree' ? 'bg-ted-red text-white shadow-md' : 'text-gray-400 hover:text-white'
              }`}
            >
              <GitFork className="w-3.5 h-3.5" />
              Org Tree
            </button>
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
            {isFormOpen ? 'Close Form' : 'Add Team Member'}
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

      {/* ─── Add / Edit Member Form with Canvas Studio ──────────────────── */}
      {isFormOpen && (
        <form onSubmit={handleSubmit} className="bg-[#111116] rounded-2xl border border-white/10 p-6 sm:p-8 space-y-8 shadow-2xl">
          <div className="border-b border-white/10 pb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-ted-red" />
                {editingMemberId ? `Edit Team Member: ${form.name}` : 'Add New Team Member'}
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                Automatic Neural AI subject isolation onto 3D Red "X" Constellation backdrop.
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
            <div className="lg:col-span-5 space-y-5">
              <div className="space-y-1">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-300 flex items-center gap-2">
                  <Wand2 className="w-4 h-4 text-ted-red" />
                  1. AI Portrait Studio (800 × 1000 Uniform 4:5 Ratio)
                </label>
                <p className="text-[11px] text-gray-400">
                  Upload any photo. The Neural AI isolates the person and places them onto the signature 3D Red "X" stage.
                </p>
              </div>

              {/* Working Hidden Canvas */}
              <canvas ref={canvasRef} className="hidden" />

              {/* Preview Frame */}
              <div className="relative aspect-[4/5] w-full max-w-[320px] mx-auto rounded-2xl overflow-hidden border-2 border-white/20 bg-black/80 shadow-2xl flex items-center justify-center group">
                {isProcessingAi ? (
                  <div className="flex flex-col items-center justify-center text-center p-6 text-ted-red space-y-3">
                    <Loader2 className="w-12 h-12 animate-spin text-ted-red" />
                    <span className="text-xs font-bold text-white tracking-wider uppercase">
                      AI Neural Segmentation...
                    </span>
                    <span className="text-[10px] text-gray-400">Isolating subject onto 3D "X" Stage</span>
                  </div>
                ) : imagePreview ? (
                  <img
                    src={imagePreview}
                    alt="Portrait preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-center p-6 text-gray-500">
                    <ImagePlus className="w-12 h-12 mb-2 stroke-[1.5] text-gray-600" />
                    <span className="text-xs font-semibold text-gray-400">No Photo Selected</span>
                    <span className="text-[11px] text-gray-600 mt-1">Upload a photo below to generate branded portrait</span>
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
                  id="team-photo-upload"
                />
                <label
                  htmlFor="team-photo-upload"
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-ted-red to-red-700 hover:from-red-600 hover:to-ted-red text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-all shadow-lg shadow-ted-red/20"
                >
                  <ImagePlus className="w-4 h-4 text-white" />
                  {rawImage ? 'Replace Photo' : 'Upload Team Member Photo'}
                </label>
              </div>

              {/* Studio Controls */}
              {rawImage && (
                <div className="p-4 rounded-xl bg-black/40 border border-white/10 space-y-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-white">
                      <Layers className="w-4 h-4 text-ted-red" />
                      Studio Backdrop Mode
                    </div>
                    {cutoutImage && (
                      <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">
                        AI Cutout Active
                      </span>
                    )}
                  </div>

                  {/* Mode Selector */}
                  <div>
                    <div className="grid grid-cols-1 gap-2">
                      {STUDIO_MODES.map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => { portraitEdited.current = true; setStudioMode(mode.id); }}
                          className={`p-2.5 rounded-xl border text-left text-[11px] transition-all flex flex-col justify-between ${
                            studioMode === mode.id
                              ? 'bg-white/15 border-ted-red text-white font-bold shadow-md shadow-ted-red/10'
                              : 'bg-white/5 border-white/10 text-gray-400 hover:text-gray-200'
                          }`}
                        >
                          <span className="font-bold text-white">{mode.name}</span>
                          <span className="text-[10px] text-gray-400">{mode.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Zoom Slider */}
                  <div>
                    <div className="flex justify-between text-[11px] text-gray-400 mb-1">
                      <span className="flex items-center gap-1"><ZoomIn className="w-3 h-3" /> Face Zoom / Scale:</span>
                      <span className="font-mono text-white">{zoom.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min="0.5"
                      max="3.0"
                      step="0.05"
                      value={zoom}
                      onChange={(e) => { portraitEdited.current = true; setZoom(parseFloat(e.target.value)); }}
                      className="w-full accent-ted-red"
                    />
                  </div>

                  {/* Pan X Slider */}
                  <div>
                    <div className="flex justify-between text-[11px] text-gray-400 mb-1">
                      <span className="flex items-center gap-1"><Move className="w-3 h-3" /> Horizontal Pan (X):</span>
                      <span className="font-mono text-white">{panX}px</span>
                    </div>
                    <input
                      type="range"
                      min="-400"
                      max="400"
                      step="5"
                      value={panX}
                      onChange={(e) => { portraitEdited.current = true; setPanX(parseInt(e.target.value, 10)); }}
                      className="w-full accent-ted-red"
                    />
                  </div>

                  {/* Pan Y Slider */}
                  <div>
                    <div className="flex justify-between text-[11px] text-gray-400 mb-1">
                      <span className="flex items-center gap-1"><Move className="w-3 h-3" /> Vertical Pan (Y):</span>
                      <span className="font-mono text-white">{panY}px</span>
                    </div>
                    <input
                      type="range"
                      min="-400"
                      max="400"
                      step="5"
                      value={panY}
                      onChange={(e) => { portraitEdited.current = true; setPanY(parseInt(e.target.value, 10)); }}
                      className="w-full accent-ted-red"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* ── Right Column: Form Fields & Hierarchy (7 cols) ── */}
            <div className="lg:col-span-7 space-y-5">
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-300 border-b border-white/10 pb-2">
                  2. Member Profile Information
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Full Name */}
                  <div>
                    <label className="text-xs font-semibold text-gray-300 block mb-1">
                      Full Name *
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

                  {/* Role */}
                  <div>
                    <label className="text-xs font-semibold text-gray-300 block mb-1">
                      Public Role Title *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Managing Director & Founder"
                      value={form.role}
                      onChange={(e) => setForm({ ...form, role: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-500 text-sm focus:outline-none focus:border-ted-red"
                    />
                  </div>
                </div>

                {/* ── Hierarchy & Nested Structure ── */}
                <div className="p-4 rounded-xl bg-black/40 border border-white/10 space-y-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-ted-red flex items-center gap-1.5">
                    <GitFork className="w-4 h-4" />
                    Hierarchy Tier & Reporting Architecture
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Tier Level */}
                    <div>
                      <label className="text-xs font-semibold text-gray-300 block mb-1">
                        Hierarchy Tier Rank
                      </label>
                      <select
                        value={form.tier}
                        onChange={(e) => setForm({ ...form, tier: parseInt(e.target.value, 10) })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-ted-red"
                      >
                        <option value={0} className="bg-zinc-900">Tier 0 — Founders & Managing Directors</option>
                        <option value={1} className="bg-zinc-900">Tier 1 — Executive Leadership (Taya, Ndske, etc.)</option>
                        <option value={2} className="bg-zinc-900">Tier 2 — Department Leaders (Operations, PR, Partnerships)</option>
                        <option value={3} className="bg-zinc-900">Tier 3 — Sub-Leads & Specialists (Faisal, Mira, etc.)</option>
                        <option value={4} className="bg-zinc-900">Tier 4 — Officers & Team Members</option>
                      </select>
                    </div>

                    {/* Reports To / Parent Leader */}
                    <div>
                      <label className="text-xs font-semibold text-gray-300 block mb-1">
                        Reports To / Direct Leader
                      </label>
                      <select
                        value={form.reports_to_id}
                        onChange={(e) => setForm({ ...form, reports_to_id: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:outline-none focus:border-ted-red"
                      >
                        <option value="" className="bg-zinc-900">None (Top-Level / Independent)</option>
                        {members
                          .filter((m) => m.id !== editingMemberId)
                          .map((m) => (
                            <option key={m.id} value={m.id} className="bg-zinc-900">
                              {m.name} ({m.role}) [Tier {m.tier}]
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Department Name */}
                    <div>
                      <label className="text-xs font-semibold text-gray-300 block mb-1">
                        Department / Stream (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Operations, Partnerships, Media"
                        value={form.department}
                        onChange={(e) => setForm({ ...form, department: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-500 text-xs focus:outline-none focus:border-ted-red"
                      />
                    </div>

                    {/* Visibility Status */}
                    <div>
                      <label className="text-xs font-semibold text-gray-300 block mb-1">
                        Visibility Status
                      </label>
                      <select
                        value={form.status}
                        onChange={(e) => setForm({ ...form, status: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-xs focus:outline-none focus:border-ted-red"
                      >
                        <option value="active" className="bg-zinc-900">Visible on Website (Active)</option>
                        <option value="hidden" className="bg-zinc-900">Hidden / Draft</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Bio */}
                <div>
                  <label className="text-xs font-semibold text-gray-300 block mb-1">
                    Biography & Responsibilities
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Professional background, certifications, and responsibilities..."
                    value={form.bio}
                    onChange={(e) => setForm({ ...form, bio: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-500 text-sm focus:outline-none focus:border-ted-red resize-none"
                  />
                </div>

                {/* Social Links */}
                <div className="space-y-3 pt-3 border-t border-white/10">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-300 block">
                    Social & Contact Links
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10">
                      <span aria-hidden="true" className="text-xs font-bold text-ted-red">TED</span>
                      <input type="url" aria-label="TED profile URL" placeholder="https://www.ted.com/profiles/…" value={form.ted}
                        onChange={e => setForm({ ...form, ted: e.target.value })}
                        className="w-full bg-transparent text-white placeholder-gray-500 text-xs focus:outline-none" />
                    </div>
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10">
                      <FiLinkedin className="w-4 h-4 text-ted-red shrink-0" />
                      <input
                        type="url"
                        placeholder="LinkedIn URL"
                        value={form.linkedin}
                        onChange={(e) => setForm({ ...form, linkedin: e.target.value })}
                        className="w-full bg-transparent text-white placeholder-gray-500 text-xs focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10">
                      <Mail className="w-4 h-4 text-ted-red shrink-0" />
                      <input
                        type="text"
                        placeholder="Email (e.g. name@tedxamman.org)"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        className="w-full bg-transparent text-white placeholder-gray-500 text-xs focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-bold tracking-wider uppercase transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={Boolean(working) || isProcessingAi}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-ted-red to-red-700 hover:from-red-600 hover:to-ted-red text-white text-xs font-bold tracking-wider uppercase transition-all shadow-lg shadow-ted-red/20 disabled:opacity-50"
                >
                  {working || (editingMemberId ? 'Save Changes' : 'Add Member')}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* ─── View 1: Org Tree View ───────────────────────────────────────── */}
      {viewMode === 'tree' && (
        <div className="bg-[#111116] rounded-2xl border border-white/10 p-6 sm:p-8 space-y-6">
          <div className="border-b border-white/10 pb-3 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <GitFork className="w-5 h-5 text-ted-red" />
                Organizational Reporting Tree
              </h3>
              <p className="text-xs text-gray-400 mt-0.5">
                Visualizing how leads and teams are nested under each leadership branch.
              </p>
            </div>
          </div>

          <div className="space-y-8 py-4">
            {/* Level 0: Founders */}
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-ted-red mb-3 flex items-center gap-2">
                <Shield className="w-4 h-4" /> Level 0 — Founders & Managing Directors
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-3xl">
                {members
                  .filter((m) => m.tier === 0)
                  .map((m) => (
                    <div key={m.id} className="p-4 rounded-xl bg-white/5 border border-ted-red/30 flex items-center gap-3">
                      <img
                        src={m.image_url.startsWith('http') ? m.image_url : `${supabaseUrl}/storage/v1/object/public${m.image_url}`}
                        alt={m.name}
                        className="w-12 h-14 rounded-lg object-cover border border-white/10"
                      />
                      <div>
                        <h4 className="text-sm font-bold text-white">{m.name}</h4>
                        <p className="text-xs text-ted-red font-semibold">{m.role}</p>
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            <div className="flex justify-center -my-3">
              <div className="w-0.5 h-8 bg-ted-red/40" />
            </div>

            {/* Level 1: Executive Leadership */}
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-amber-400 mb-3 flex items-center gap-2">
                <Layers className="w-4 h-4" /> Level 1 — Executive Leadership
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-4xl">
                {members
                  .filter((m) => m.tier === 1)
                  .map((m) => (
                    <div key={m.id} className="p-4 rounded-xl bg-white/5 border border-amber-500/30 flex items-center gap-3">
                      <img
                        src={m.image_url.startsWith('http') ? m.image_url : `${supabaseUrl}/storage/v1/object/public${m.image_url}`}
                        alt={m.name}
                        className="w-12 h-14 rounded-lg object-cover border border-white/10"
                      />
                      <div>
                        <h4 className="text-sm font-bold text-white">{m.name}</h4>
                        <p className="text-xs text-amber-300 font-semibold">{m.role}</p>
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            <div className="flex justify-center -my-3">
              <div className="w-0.5 h-8 bg-amber-500/40" />
            </div>

            {/* Level 2: Department Leaders */}
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-indigo-400 mb-3 flex items-center gap-2">
                <GitFork className="w-4 h-4" /> Level 2 — Department Leaders & Leads
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {members
                  .filter((m) => m.tier === 2)
                  .map((lead) => {
                    const subLeads = members.filter((sub) => {
                      const parentId = sub.reports_to_id || sub.links?.find((l) => l.icon === 'reports_to')?.href;
                      return parentId === lead.id;
                    });

                    return (
                      <div key={lead.id} className="p-4 rounded-xl bg-white/5 border border-indigo-500/30 space-y-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={lead.image_url.startsWith('http') ? lead.image_url : `${supabaseUrl}/storage/v1/object/public${lead.image_url}`}
                            alt={lead.name}
                            className="w-12 h-14 rounded-lg object-cover border border-white/10"
                          />
                          <div>
                            <h4 className="text-sm font-bold text-white">{lead.name}</h4>
                            <p className="text-xs text-indigo-300 font-semibold">{lead.role}</p>
                          </div>
                        </div>

                        {subLeads.length > 0 && (
                          <div className="pl-4 border-l-2 border-indigo-500/30 space-y-2 pt-2">
                            <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Reports to {lead.name.split(' ')[0]}:</span>
                            {subLeads.map((sub) => (
                              <div key={sub.id} className="flex items-center gap-2 p-2 rounded-lg bg-black/40 border border-white/5">
                                <img
                                  src={sub.image_url.startsWith('http') ? sub.image_url : `${supabaseUrl}/storage/v1/object/public${sub.image_url}`}
                                  alt={sub.name}
                                  className="w-8 h-10 rounded-md object-cover"
                                />
                                <div className="min-w-0">
                                  <h5 className="text-xs font-bold text-white truncate">{sub.name}</h5>
                                  <p className="text-[10px] text-emerald-400 truncate">{sub.role}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── View 2: Cards Grid View ─────────────────────────────────────── */}
      {viewMode === 'cards' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-gray-300 flex items-center gap-2">
              <Contact className="w-4 h-4 text-ted-red" />
              Active Team Members ({members.length})
            </h2>
            <button
              onClick={loadMembers}
              className="text-xs text-gray-400 hover:text-white flex items-center gap-1.5 p-1.5 rounded-lg hover:bg-white/5"
              title="Refresh List"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {loading ? (
            <div className="p-12 text-center text-gray-500 bg-[#111116] rounded-2xl border border-white/10">
              <RefreshCw className="w-8 h-8 mx-auto animate-spin mb-3 text-ted-red" />
              <p className="text-sm">Loading team members...</p>
            </div>
          ) : members.length === 0 ? (
            <div className="p-12 text-center bg-[#111116] rounded-2xl border border-white/10 space-y-3">
              <Contact className="w-12 h-12 mx-auto text-gray-600" />
              <h3 className="text-base font-bold text-white">No Team Members Found</h3>
              <p className="text-xs text-gray-400 max-w-sm mx-auto">
                Click the "Add Team Member" button above to add a team member.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {members.map((member) => {
                const fullImage = member.image_url.startsWith('http')
                  ? member.image_url
                  : `${supabaseUrl}/storage/v1/object/public${member.image_url}`;
                const badge = getTierBadge(member.tier);
                const leaderName = getLeaderName(member.reports_to_id, member.links);

                return (
                  <div
                    key={member.id}
                    className="bg-[#111116] rounded-2xl border border-white/10 overflow-hidden flex flex-col justify-between hover:border-white/20 transition-all shadow-lg group"
                  >
                    <div className="p-5 flex gap-4 items-start">
                      {/* Portrait Thumbnail */}
                      <div className="w-20 aspect-[4/5] rounded-xl overflow-hidden bg-black/50 shrink-0 border border-white/10 shadow-md">
                        <img
                          src={fullImage}
                          alt={member.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>

                      {/* Information */}
                      <div className="flex-1 min-w-0 space-y-1">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider ${badge.color}`}>
                          {badge.label}
                        </span>
                        <h3 className="text-base font-bold text-white truncate">{member.name}</h3>
                        <p className="text-xs text-ted-red font-semibold truncate">{member.role}</p>

                        {leaderName && (
                          <p className="text-[10px] text-amber-400 font-medium flex items-center gap-1 pt-0.5">
                            <UserCheck className="w-3 h-3 shrink-0" /> Reports to: {leaderName}
                          </p>
                        )}

                        {member.bio && (
                          <p className="text-[11px] text-gray-400 line-clamp-2 leading-relaxed pt-1">
                            {member.bio}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Actions Bar */}
                    <div className="px-5 py-3 bg-black/40 border-t border-white/5 flex items-center justify-between text-xs">
                      <button
                        onClick={() => toggleStatus(member)}
                        disabled={Boolean(working)}
                        className={`flex items-center gap-1.5 font-bold transition-colors ${
                          member.status === 'active'
                            ? 'text-emerald-400 hover:text-emerald-300'
                            : 'text-amber-400 hover:text-amber-300'
                        }`}
                        title="Toggle Active / Hidden"
                      >
                        {member.status === 'active' ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        {member.status === 'active' ? 'Active' : 'Hidden'}
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => startEdit(member)}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white transition-colors"
                          title="Edit Member"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => deleteMember(member)}
                          className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 hover:text-red-300 transition-colors"
                          title="Delete Member"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
