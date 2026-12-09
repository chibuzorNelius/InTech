import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Link2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { safeExternalUrl } from '../../lib/formatters.js';
import EventCard from '../../components/EventCard.jsx';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function getDefaultStartDateTime() {
  const d = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  d.setHours(10, 0, 0, 0);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

export default function SubmitEventPage() {
  const { user, profile, ensureProfile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editEventId = searchParams.get('edit');

  const [step, setStep] = useState(1);
  const [categories, setCategories] = useState([]);
  const [loadingInit, setLoadingInit] = useState(Boolean(editEventId));
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [error, setError] = useState('');
  const [submittedEvent, setSubmittedEvent] = useState(null);

  // Step 1: Basics & Pricing
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [format, setFormat] = useState('in_person');
  const [isFree, setIsFree] = useState(true);
  const [priceAmount, setPriceAmount] = useState('0');
  const [currency, setCurrency] = useState('NGN');
  const [description, setDescription] = useState('');

  // Step 2: Logistics, Links & Optional Cover
  const [managementType, setManagementType] = useState('external');
  const [startAt, setStartAt] = useState(getDefaultStartDateTime);
  const [endAt, setEndAt] = useState('');
  const [location, setLocation] = useState('');
  const [city, setCity] = useState('Lagos');
  const [country, setCountry] = useState('Nigeria');
  const [organizerName, setOrganizerName] = useState('');
  const [registrationUrl, setRegistrationUrl] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [coverUrlInput, setCoverUrlInput] = useState('');
  const [coverImage, setCoverImage] = useState(null);

  useEffect(() => {
    if (!editEventId && profile?.display_name && !organizerName) {
      setOrganizerName(profile.display_name);
    }
  }, [editEventId, profile, organizerName]);

  useEffect(() => {
    if (!supabase) return;
    supabase
      .from('categories')
      .select('id, name, slug')
      .eq('is_approved', true)
      .order('display_order', { ascending: true })
      .then(({ data }) => {
        if (data && data.length > 0) {
          setCategories(data);
          setCategoryId((prev) => prev || data[0].id);
        }
      });
  }, []);

  useEffect(() => {
    if (!supabase || !editEventId || !user) return;
    setLoadingInit(true);
    Promise.all([
      supabase.from('events').select('*').eq('id', editEventId).eq('submitted_by', user.id).single(),
      supabase
        .from('event_images')
        .select('*')
        .eq('event_id', editEventId)
        .order('display_order', { ascending: true }),
    ])
      .then(([evRes, imgRes]) => {
        if (evRes.error || !evRes.data) {
          setError('Could not load submission for editing.');
          return;
        }
        const ev = evRes.data;
        setTitle(ev.title || '');
        setDescription(ev.description || '');
        setCategoryId(ev.category_id || '');
        setManagementType(ev.management_type || 'external');
        setFormat(ev.format || 'in_person');
        setLocation(ev.location || '');
        setCity(ev.city || '');
        setCountry(ev.country || '');
        setStartAt(ev.start_at ? ev.start_at.slice(0, 16) : getDefaultStartDateTime());
        setEndAt(ev.end_at ? ev.end_at.slice(0, 16) : '');
        setOrganizerName(ev.organizer_name || '');
        setRegistrationUrl(ev.registration_url || ev.source_url || '');
        setIsFree(Boolean(ev.is_free));
        setPriceAmount(String(ev.price_amount || 0));
        setCurrency(ev.currency || 'NGN');
        setTagsText(Array.isArray(ev.tags) ? ev.tags.join(', ') : '');

        const imgs = imgRes.data || [];
        const primary =
          imgs.find((i) => i.is_primary) ||
          (ev.cover_image_url ? { image_url: ev.cover_image_url, is_primary: true } : null);
        if (primary && primary.image_url) {
          setCoverUrlInput(primary.image_url);
          setCoverImage({
            previewUrl: primary.image_url,
            image_url: primary.image_url,
            storage_path: primary.storage_path || '',
            is_primary: true,
          });
        }
      })
      .finally(() => setLoadingInit(false));
  }, [editEventId, user]);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) || null,
    [categories, categoryId]
  );

  const previewCoverUrl = useMemo(() => {
    if (coverImage?.previewUrl) return coverImage.previewUrl;
    return safeExternalUrl(coverUrlInput);
  }, [coverImage, coverUrlInput]);

  const livePreviewEvent = useMemo(
    () => ({
      id: 'preview',
      title: title.trim() || 'Your Tech Event Title',
      description:
        description.trim() ||
        'Provide a concise overview of your hackathon, summit, or technical workshop so attendees immediately see what they will learn and build.',
      categories: selectedCategory || { name: 'Technology' },
      management_type: managementType,
      status: 'pending',
      start_at: startAt ? new Date(startAt).toISOString() : new Date().toISOString(),
      end_at: endAt ? new Date(endAt).toISOString() : null,
      format,
      location:
        format === 'online'
          ? location.trim() || 'Online Live Stream'
          : location.trim() || `${city || 'Lagos'}, ${country || 'Nigeria'}`,
      city: city.trim() || 'Lagos',
      country: country.trim() || 'Nigeria',
      organizer_name: organizerName.trim() || 'Your Organization',
      is_free: isFree,
      price_amount: isFree ? 0 : Number(priceAmount || 0),
      currency,
      price_verified: true,
      cover_image_url: previewCoverUrl,
    }),
    [
      title,
      description,
      selectedCategory,
      managementType,
      startAt,
      endAt,
      format,
      location,
      city,
      country,
      organizerName,
      isFree,
      priceAmount,
      currency,
      previewCoverUrl,
    ]
  );

  const handleCoverFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setError('Only JPEG, PNG, and WebP images are supported.');
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError('Image must be 5 MB or smaller.');
      return;
    }
    setError('');
    setCoverUrlInput('');
    setCoverImage({
      file,
      previewUrl: URL.createObjectURL(file),
      is_primary: true,
    });
  };

  const handleNextStep = () => {
    setError('');
    if (!title.trim() || title.trim().length < 4) {
      setError('Please enter a descriptive event title (at least 4 characters).');
      return;
    }
    if (!description.trim() || description.trim().length < 20) {
      setError('Please add a brief description (at least 20 characters) for attendees.');
      return;
    }
    if (!isFree && Number(priceAmount) <= 0) {
      setError('Paid events must specify a ticket price greater than 0.');
      return;
    }
    setStep(2);
  };

  const uploadCoverIfFile = async () => {
    if (coverImage?.file) {
      const ext = coverImage.file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const filePath = `${user.id}/${Date.now()}-cover.${ext}`;
      setUploadProgress('Uploading cover image...');
      const { error: upErr } = await supabase.storage
        .from('event-media')
        .upload(filePath, coverImage.file, { cacheControl: '3600', upsert: false });

      if (upErr) throw new Error(`Image upload failed: ${upErr.message}`);
      const { data: pubData } = supabase.storage.from('event-media').getPublicUrl(filePath);
      return {
        image_url: pubData.publicUrl,
        storage_path: filePath,
      };
    }

    const validUrl = safeExternalUrl(coverUrlInput || coverImage?.image_url);
    if (validUrl) {
      return {
        image_url: validUrl,
        storage_path: coverImage?.storage_path || '',
      };
    }

    return { image_url: '', storage_path: '' };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!organizerName.trim()) {
      setError('Please enter an organizer or community name.');
      return;
    }
    if (!startAt) {
      setError('Please choose a start date and time.');
      return;
    }
    if (endAt && new Date(endAt) < new Date(startAt)) {
      setError('End date cannot be earlier than start date.');
      return;
    }
    if (format !== 'online' && !location.trim()) {
      setError('Please enter a venue or city location for in-person or hybrid events.');
      return;
    }
    if (managementType === 'external' && !safeExternalUrl(registrationUrl)) {
      setError('External events require a valid https:// official or registration link.');
      return;
    }
    if (coverUrlInput.trim() && !safeExternalUrl(coverUrlInput)) {
      setError('Optional cover image URL must start with https:// or http://.');
      return;
    }

    setSubmitting(true);
    try {
      if (!profile) {
        await ensureProfile();
      }

      const coverRecord = await uploadCoverIfFile();
      const parsedTags = tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const cleanUrl = safeExternalUrl(registrationUrl);

      const eventPayload = {
        title: title.trim(),
        description: description.trim(),
        category_id: categoryId || null,
        management_type: managementType,
        status: 'pending',
        rejection_reason: null,
        start_at: new Date(startAt).toISOString(),
        end_at: endAt ? new Date(endAt).toISOString() : null,
        format,
        location:
          format === 'online'
            ? location.trim() || 'Online Live Event'
            : location.trim(),
        city: city.trim(),
        country: country.trim(),
        organizer_name: organizerName.trim(),
        source_url: cleanUrl,
        registration_url: cleanUrl,
        is_free: isFree,
        price_amount: isFree ? 0 : Math.max(0, Number(priceAmount || 0)),
        currency,
        price_verified: true,
        tags: parsedTags,
        cover_image_url: coverRecord.image_url,
        submitted_by: user.id,
      };

      setUploadProgress('Submitting your event...');
      let savedEvent;
      if (editEventId) {
        const { data, error: updErr } = await supabase
          .from('events')
          .update(eventPayload)
          .eq('id', editEventId)
          .eq('submitted_by', user.id)
          .select('*')
          .single();
        if (updErr) throw updErr;
        savedEvent = data;
        await supabase.from('event_images').delete().eq('event_id', savedEvent.id);
      } else {
        const slug = `${title
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .slice(0, 48)}-${Date.now().toString(36)}`;
        const { data, error: insErr } = await supabase
          .from('events')
          .insert({ ...eventPayload, slug })
          .select('*')
          .single();
        if (insErr) throw insErr;
        savedEvent = data;
      }

      if (coverRecord.image_url) {
        await supabase.from('event_images').insert({
          event_id: savedEvent.id,
          image_url: coverRecord.image_url,
          storage_path: coverRecord.storage_path,
          caption: savedEvent.title,
          is_primary: true,
          display_order: 0,
          uploaded_by: user.id,
        });
      }

      setSubmittedEvent(savedEvent);
      showToast('Event submitted! Visible in your feed now.', 'success');
    } catch (err) {
      const msg = err.message || 'Event submission failed.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
      setUploadProgress('');
    }
  };

  if (loadingInit) {
    return <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />;
  }

  if (submittedEvent) {
    return (
      <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-5">
        <CheckCircle2 className="w-11 h-11 text-emerald-600 mx-auto" />
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Event Submitted Successfully
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            <strong>{submittedEvent.title}</strong> is saved and visible in your live
            Discover feed right away with status{' '}
            <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">pending</code> while an
            administrator completes directory verification.
          </p>
        </div>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Link
            to={`/events/${submittedEvent.id}`}
            className="px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
          >
            Preview Event Page
          </Link>
          <Link
            to="/events"
            className="px-4 py-2.5 text-sm font-semibold text-slate-900 bg-slate-100 rounded-lg hover:bg-slate-200"
          >
            Open Live Discovery Feed
          </Link>
          <button
            type="button"
            onClick={() => {
              setSubmittedEvent(null);
              setStep(1);
              setTitle('');
              setDescription('');
              navigate('/dashboard/submit');
            }}
            className="px-4 py-2.5 text-sm font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            Submit Another
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl space-y-6">
      <section className="bg-slate-950 text-white rounded-2xl p-6 sm:p-8 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-wider text-blue-400">
            Fast 2-Step Organizer Submission
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            {editEventId ? 'Edit & Resubmit Event' : 'Submit a Tech Event'}
          </h1>
          <p className="text-sm text-slate-300 max-w-xl">
            Publish a hackathon, conference, or meetup in under 60 seconds with live card preview.
          </p>
        </div>

        {/* 2-Step Segmented Switcher */}
        <div className="flex items-center gap-1.5 p-1.5 bg-slate-900 border border-slate-800 rounded-xl shrink-0 self-start lg:self-center max-w-full overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              step === 1 ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            01. Event Essentials
          </button>
          <button
            type="button"
            onClick={handleNextStep}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              step === 2 ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            02. Date, Link &amp; Visual
          </button>
        </div>
      </section>

      {error && (
        <div role="alert" className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form Column */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 min-w-0 bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 space-y-6"
        >
          <AnimatePresence mode="wait">
            {step === 1 ? (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 8 }}
                transition={{ duration: 0.2 }}
                className="space-y-5"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Event Title <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Lagos AI Systems Hackathon 2027"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Category Track <span className="text-rose-600">*</span>
                  </label>
                  <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar gap-1.5 pb-1">
                    {categories.map((c) => {
                      const active = categoryId === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setCategoryId(c.id)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Format
                    </label>
                    <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                      {[
                        { value: 'in_person', label: 'In-Person' },
                        { value: 'online', label: 'Online' },
                        { value: 'hybrid', label: 'Hybrid' },
                      ].map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setFormat(opt.value)}
                          className={`py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                            format === opt.value
                              ? 'bg-white text-slate-950 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Admission Pricing
                    </label>
                    <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => {
                          setIsFree(true);
                          setPriceAmount('0');
                        }}
                        className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                          isFree ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
                        }`}
                      >
                        Free Event
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsFree(false)}
                        className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                          !isFree ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
                        }`}
                      >
                        Paid Ticket
                      </button>
                    </div>
                  </div>
                </div>

                {!isFree && (
                  <div className="grid grid-cols-2 gap-3 p-4 bg-slate-50 border border-slate-200 rounded-xl">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Ticket Price
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={priceAmount}
                        onChange={(e) => setPriceAmount(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Currency
                      </label>
                      <select
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="NGN">NGN</option>
                        <option value="USD">USD</option>
                        <option value="GBP">GBP</option>
                        <option value="EUR">EUR</option>
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Event Overview &amp; Highlights <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Share key themes, speakers, prizes, and who should attend..."
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                  >
                    <span>Continue to Date, Link &amp; Visual</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Organizer / Community <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={organizerName}
                      onChange={(e) => setOrganizerName(e.target.value)}
                      placeholder="e.g. GDG Lagos / Paystack Dev"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Registration Flow
                    </label>
                    <select
                      value={managementType}
                      onChange={(e) => setManagementType(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="external">External Link (Eventbrite / Official Site)</option>
                      <option value="intech">InTech Hosted Demo Registration</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Start Date &amp; Time <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={startAt}
                      onChange={(e) => setStartAt(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      End Date &amp; Time (Optional)
                    </label>
                    <input
                      type="datetime-local"
                      value={endAt}
                      onChange={(e) => setEndAt(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Venue or Stream Platform {format !== 'online' && <span className="text-rose-600">*</span>}
                    </label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder={
                        format === 'online'
                          ? 'Zoom / YouTube Live / Discord'
                          : 'e.g. Landmark Event Centre, Victoria Island, Lagos'
                      }
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">City</label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Country</label>
                    <input
                      type="text"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Official Registration / Eventbrite URL{' '}
                      {managementType === 'external' && <span className="text-rose-600">*</span>}
                    </label>
                    <div className="relative">
                      <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="url"
                        value={registrationUrl}
                        onChange={(e) => setRegistrationUrl(e.target.value)}
                        placeholder="https://www.eventbrite.com/e/..."
                        className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Tags (Optional, comma-separated)
                    </label>
                    <input
                      type="text"
                      value={tagsText}
                      onChange={(e) => setTagsText(e.target.value)}
                      placeholder="e.g. Lagos, AI, Hackathon, Free"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                {/* Optional Cover Image URL or Upload */}
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700">
                      Event Banner Image (Optional — blank uses InTech typographic card)
                    </label>
                    {(coverImage || coverUrlInput) && (
                      <button
                        type="button"
                        onClick={() => {
                          setCoverImage(null);
                          setCoverUrlInput('');
                        }}
                        className="inline-flex items-center gap-1 text-xs text-rose-600 hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Clear image</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="url"
                      value={coverUrlInput}
                      onChange={(e) => {
                        setCoverUrlInput(e.target.value);
                        setCoverImage(null);
                      }}
                      placeholder="Paste https:// image URL (optional)"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                    />
                    <label className="flex items-center justify-center gap-2 px-4 py-2.5 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-blue-500 bg-slate-50 text-xs font-semibold text-slate-700 min-w-0">
                      <UploadCloud className="w-4 h-4 text-slate-500 shrink-0" />
                      <span className="truncate">{coverImage?.file ? coverImage.file.name : 'Or upload JPEG/PNG/WebP'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleCoverFileSelect}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>

                  <div className="flex items-center gap-3">
                    {uploadProgress && (
                      <span className="text-xs text-slate-500">{uploadProgress}</span>
                    )}
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-6 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
                    >
                      {submitting
                        ? 'Publishing...'
                        : editEventId
                          ? 'Save & Update Event'
                          : 'Submit Event'}
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </form>

        {/* Live Card Preview Column */}
        <aside className="lg:col-span-5 min-w-0 lg:sticky lg:top-24 space-y-3">
          <div className="text-xs font-semibold text-slate-500">Live Event Card Preview</div>
          <EventCard event={livePreviewEvent} />
          <p className="text-xs text-slate-500 leading-relaxed">
            If no custom banner URL or image file is provided, InTech automatically renders the dark
            editorial typographic card shown above—never reusing another event&apos;s photo.
          </p>
        </aside>
      </div>
    </div>
  );
}
