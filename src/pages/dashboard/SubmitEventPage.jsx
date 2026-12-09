import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ImagePlus, Trash2, UploadCloud } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { safeExternalUrl } from '../../lib/formatters.js';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const EDITORIAL_COVER_PRESETS = [
  { label: 'Keynote Stage', url: '/src/assets/images/hero_lagos_keynote_1796801772574.jpg' },
  { label: 'Hackathon Sprint', url: '/src/assets/images/event_hackathon_sprint_1796801772588.jpg' },
  { label: 'Startup Pitch', url: '/src/assets/images/event_startup_pitch_1796801773920.jpg' },
  { label: 'AI Workshop', url: '/src/assets/images/event_ai_workshop_1796801773889.jpg' },
  { label: 'Security Forum', url: '/src/assets/images/event_cybersecurity_forum_1796801773682.jpg' },
  { label: 'Design Meetup', url: '/src/assets/images/event_design_meetup_1796801774349.jpg' },
];

export default function SubmitEventPage() {
  const { user, profile, ensureProfile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editEventId = searchParams.get('edit');

  const [categories, setCategories] = useState([]);
  const [loadingInit, setLoadingInit] = useState(Boolean(editEventId));
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [error, setError] = useState('');
  const [submittedEvent, setSubmittedEvent] = useState(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [managementType, setManagementType] = useState('external');
  const [format, setFormat] = useState('in_person');
  const [location, setLocation] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('Nigeria');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [applicationDeadline, setApplicationDeadline] = useState('');
  const [organizerName, setOrganizerName] = useState('');
  const [organizerWebsite, setOrganizerWebsite] = useState('');
  const [organizerContact, setOrganizerContact] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [registrationUrl, setRegistrationUrl] = useState('');
  const [isFree, setIsFree] = useState(true);
  const [priceAmount, setPriceAmount] = useState('0');
  const [currency, setCurrency] = useState('NGN');
  const [eligibility, setEligibility] = useState('');
  const [schedule, setSchedule] = useState('');
  const [tagsText, setTagsText] = useState('');

  const [coverImage, setCoverImage] = useState(null);
  const [galleryImages, setGalleryImages] = useState([]);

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
        setStartAt(ev.start_at ? ev.start_at.slice(0, 16) : '');
        setEndAt(ev.end_at ? ev.end_at.slice(0, 16) : '');
        setApplicationDeadline(ev.application_deadline ? ev.application_deadline.slice(0, 16) : '');
        setOrganizerName(ev.organizer_name || '');
        setOrganizerWebsite(ev.organizer_website || '');
        setOrganizerContact(ev.organizer_contact || '');
        setSourceUrl(ev.source_url || '');
        setRegistrationUrl(ev.registration_url || '');
        setIsFree(Boolean(ev.is_free));
        setPriceAmount(String(ev.price_amount || 0));
        setCurrency(ev.currency || 'NGN');
        setEligibility(ev.eligibility || '');
        setSchedule(ev.schedule || '');
        setTagsText(Array.isArray(ev.tags) ? ev.tags.join(', ') : '');

        const imgs = imgRes.data || [];
        const primary =
          imgs.find((i) => i.is_primary) ||
          (ev.cover_image_url ? { image_url: ev.cover_image_url, is_primary: true } : null);
        if (primary) {
          setCoverImage({
            previewUrl: primary.image_url,
            image_url: primary.image_url,
            storage_path: primary.storage_path || '',
            is_primary: true,
          });
        }
        setGalleryImages(
          imgs
            .filter((i) => !i.is_primary)
            .map((i) => ({
              previewUrl: i.image_url,
              image_url: i.image_url,
              storage_path: i.storage_path || '',
              is_primary: false,
            }))
        );
      })
      .finally(() => setLoadingInit(false));
  }, [editEventId, user]);

  const validateFile = (file) => {
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return 'Only JPEG, PNG, and WebP images are supported.';
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return 'Image must be 5 MB or smaller.';
    }
    return '';
  };

  const handleCoverSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateFile(file);
    if (err) {
      setError(err);
      return;
    }
    setError('');
    setCoverImage({
      file,
      previewUrl: URL.createObjectURL(file),
      is_primary: true,
    });
  };

  const handleGallerySelect = (e) => {
    const files = Array.from(e.target.files || []);
    const next = [];
    for (const file of files) {
      const err = validateFile(file);
      if (err) {
        setError(err);
        return;
      }
      next.push({
        file,
        previewUrl: URL.createObjectURL(file),
        is_primary: false,
      });
    }
    setError('');
    setGalleryImages((prev) => [...prev, ...next].slice(0, 5));
  };

  const uploadSingleImage = async (imgObj, index) => {
    if (!imgObj.file) {
      return {
        image_url: imgObj.image_url,
        storage_path: imgObj.storage_path || '',
        is_primary: imgObj.is_primary,
        display_order: index,
      };
    }

    const ext = imgObj.file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const filePath = `${user.id}/${Date.now()}-${index}.${ext}`;

    const { error: upErr } = await supabase.storage
      .from('event-media')
      .upload(filePath, imgObj.file, { cacheControl: '3600', upsert: false });

    if (upErr) {
      throw new Error(`Image upload failed: ${upErr.message}`);
    }

    const { data: pubData } = supabase.storage.from('event-media').getPublicUrl(filePath);
    return {
      image_url: pubData.publicUrl,
      storage_path: filePath,
      is_primary: imgObj.is_primary,
      display_order: index,
    };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!title.trim() || !description.trim() || !organizerName.trim() || !startAt) {
      setError('Please complete all required fields (title, description, organizer, and start date).');
      return;
    }

    if (format !== 'online' && !location.trim()) {
      setError('Please enter a venue or city location for in-person/hybrid events.');
      return;
    }

    if (!coverImage) {
      setError('Please upload a cover image or select one of the verified editorial covers below.');
      return;
    }

    if (endAt && new Date(endAt) < new Date(startAt)) {
      setError('End date and time cannot be earlier than start date and time.');
      return;
    }

    if (managementType === 'external' && !safeExternalUrl(registrationUrl || sourceUrl)) {
      setError('External events require a valid https:// official or registration URL.');
      return;
    }

    if (organizerWebsite && !safeExternalUrl(organizerWebsite)) {
      setError('Organizer website must start with http:// or https://.');
      return;
    }

    setSubmitting(true);
    try {
      if (!profile) {
        await ensureProfile();
      }
      setUploadProgress('Preparing event images...');
      const allImages = [coverImage, ...galleryImages];
      const uploadedRecords = [];
      for (let i = 0; i < allImages.length; i++) {
        setUploadProgress(`Processing image ${i + 1} of ${allImages.length}...`);
        uploadedRecords.push(await uploadSingleImage(allImages[i], i));
      }

      const primaryRecord = uploadedRecords[0];
      const parsedTags = tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const eventPayload = {
        title: title.trim(),
        description: description.trim(),
        category_id: categoryId || null,
        management_type: managementType,
        status: 'pending',
        rejection_reason: null,
        start_at: new Date(startAt).toISOString(),
        end_at: endAt ? new Date(endAt).toISOString() : null,
        application_deadline: applicationDeadline ? new Date(applicationDeadline).toISOString() : null,
        format,
        location: format === 'online' && !location.trim() ? 'Online' : location.trim(),
        city: city.trim(),
        country: country.trim(),
        organizer_name: organizerName.trim(),
        organizer_website: organizerWebsite.trim(),
        organizer_contact: organizerContact.trim(),
        source_url: sourceUrl.trim() || registrationUrl.trim(),
        registration_url: registrationUrl.trim() || sourceUrl.trim(),
        is_free: isFree,
        price_amount: isFree ? 0 : Math.max(0, Number(priceAmount || 0)),
        currency,
        price_verified: managementType === 'intech',
        eligibility: eligibility.trim(),
        schedule: schedule.trim(),
        tags: parsedTags,
        cover_image_url: primaryRecord.image_url,
        submitted_by: user.id,
      };

      setUploadProgress('Saving submission to Supabase...');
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
        const slug = `${title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}-${Date.now().toString(36)}`;
        const { data, error: insErr } = await supabase
          .from('events')
          .insert({ ...eventPayload, slug })
          .select('*')
          .single();
        if (insErr) throw insErr;
        savedEvent = data;
      }

      if (uploadedRecords.length > 0) {
        const { error: imgErr } = await supabase.from('event_images').insert(
          uploadedRecords.map((rec) => ({
            ...rec,
            event_id: savedEvent.id,
            uploaded_by: user.id,
          }))
        );
        if (imgErr) throw imgErr;
      }

      setSubmittedEvent(savedEvent);
    } catch (err) {
      setError(err.message || 'Event submission failed.');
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
      <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
        <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Submission Saved for Moderation Review
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          <strong>{submittedEvent.title}</strong> has been stored in Supabase with status{' '}
          <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">pending</code>. An
          administrator reviews and approves community submissions before they go live in the public
          directory.
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Link
            to="/dashboard/bookings"
            className="px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
          >
            View My Submissions
          </Link>
          <button
            type="button"
            onClick={() => {
              setSubmittedEvent(null);
              navigate('/dashboard/submit');
            }}
            className="px-4 py-2.5 text-sm font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            Submit Another Event
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      <section className="bg-slate-950 text-white rounded-2xl p-6 sm:p-8 border border-slate-800 space-y-1.5">
        <p className="text-xs font-semibold tracking-wider text-blue-400">
          Organizer &amp; Community Intake
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
          {editEventId ? 'Edit & Resubmit Event' : 'Submit a Tech Event'}
        </h1>
        <p className="text-sm text-slate-300 max-w-2xl">
          Publish a hackathon, multi-track summit, workshop, or fellowship. All submissions save
          directly to Supabase and enter the moderation queue before public release.
        </p>
      </section>

      {error && (
        <div role="alert" className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Event Title <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Lagos AI Systems Workshop"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Event Description <span className="text-rose-600">*</span>
            </label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the agenda, target audience, tracks, and key outcomes..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Track / Category <span className="text-rose-600">*</span>
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Registration Management Type
            </label>
            <select
              value={managementType}
              onChange={(e) => setManagementType(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="external">Externally Managed (Official Website Link)</option>
              <option value="intech">InTech-Managed Registration / Booking</option>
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
              End Date &amp; Time
            </label>
            <input
              type="datetime-local"
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Application / Registration Deadline
            </label>
            <input
              type="datetime-local"
              value={applicationDeadline}
              onChange={(e) => setApplicationDeadline(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Format</label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="in_person">In-Person</option>
              <option value="online">Online</option>
              <option value="hybrid">Hybrid</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Venue / Location {format !== 'online' && <span className="text-rose-600">*</span>}
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={format === 'online' ? 'Online' : 'e.g. Landmark Event Center, Lagos'}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">City</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Lagos"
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

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Organizer Name <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              value={organizerName}
              onChange={(e) => setOrganizerName(e.target.value)}
              placeholder="Organization or Community Name"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Organizer Website
            </label>
            <input
              type="text"
              value={organizerWebsite}
              onChange={(e) => setOrganizerWebsite(e.target.value)}
              placeholder="https://organizer.org"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Official Source URL {managementType === 'external' && <span className="text-rose-600">*</span>}
            </label>
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://official-event.org"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Registration / Application URL
            </label>
            <input
              type="url"
              value={registrationUrl}
              onChange={(e) => setRegistrationUrl(e.target.value)}
              placeholder="https://official-event.org/register"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Pricing</label>
            <div className="flex items-center gap-4 pt-1.5">
              <label className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} />
                <span>Free to attend</span>
              </label>
            </div>
          </div>

          {!isFree && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Ticket Price</label>
                <input
                  type="number"
                  min="0"
                  value={priceAmount}
                  onChange={(e) => setPriceAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Currency</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="NGN">NGN</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>
            </div>
          )}

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Tags (comma-separated)
            </label>
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="e.g. Lagos, AI, Python, Students"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Eligibility Requirements
            </label>
            <input
              type="text"
              value={eligibility}
              onChange={(e) => setEligibility(e.target.value)}
              placeholder="e.g. Open to university students and early-career engineers"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Schedule Highlights
            </label>
            <textarea
              rows={2}
              value={schedule}
              onChange={(e) => setSchedule(e.target.value)}
              placeholder="Keynotes, workshops, or submission milestones"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        {/* Cover & Gallery Image Uploads (Supabase Storage + Editorial Presets) */}
        <div className="pt-5 border-t border-slate-200 space-y-5">
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-700">
              Primary Cover Image <span className="text-rose-600">*</span> (Upload JPEG/PNG/WebP max 5 MB or choose an editorial cover)
            </label>

            {coverImage ? (
              <div className="relative aspect-[16/9] max-w-md rounded-xl overflow-hidden border border-slate-200">
                <img src={coverImage.previewUrl} alt="Cover preview" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setCoverImage(null)}
                  className="absolute top-2 right-2 p-1.5 bg-slate-900/80 text-white rounded-lg hover:bg-rose-600"
                  aria-label="Remove cover image"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-6 cursor-pointer hover:border-blue-500 bg-slate-50">
                <UploadCloud className="w-6 h-6 text-slate-400 mb-1.5" />
                <span className="text-xs font-semibold text-slate-700">Click to upload custom cover image</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleCoverSelect} className="hidden" />
              </label>
            )}

            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-500">Or select an editorial preset cover:</div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {EDITORIAL_COVER_PRESETS.map((preset) => {
                  const active = coverImage?.image_url === preset.url;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        setCoverImage({
                          previewUrl: preset.url,
                          image_url: preset.url,
                          storage_path: '',
                          is_primary: true,
                        })
                      }
                      className={`group text-left rounded-lg overflow-hidden border transition-all ${
                        active ? 'border-blue-600 ring-2 ring-blue-600' : 'border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <div className="aspect-[16/10] bg-slate-900 overflow-hidden">
                        <img src={preset.url} alt={preset.label} className="w-full h-full object-cover" />
                      </div>
                      <div className="px-2 py-1 text-[11px] font-medium text-slate-700 truncate bg-white">
                        {preset.label}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Additional Gallery Images (Optional, up to 5)
            </label>
            <div className="flex flex-wrap gap-3">
              {galleryImages.map((img, idx) => (
                <div key={idx} className="relative w-28 h-20 rounded-lg overflow-hidden border border-slate-200">
                  <img src={img.previewUrl} alt={`Gallery ${idx + 1}`} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setGalleryImages((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove gallery image"
                    className="absolute top-1 right-1 p-1 bg-slate-900/80 text-white rounded"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
              {galleryImages.length < 5 && (
                <label className="w-28 h-20 border border-dashed border-slate-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-blue-500 text-slate-500">
                  <ImagePlus className="w-4 h-4" />
                  <span className="text-[11px] mt-1">Add Image</span>
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleGallerySelect}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <span className="text-xs text-slate-500">
            {uploadProgress || 'Submissions enter pending status until approved by an administrator.'}
          </span>
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
          >
            {submitting ? 'Submitting...' : editEventId ? 'Save & Resubmit' : 'Submit for Review'}
          </button>
        </div>
      </form>
    </div>
  );
}
