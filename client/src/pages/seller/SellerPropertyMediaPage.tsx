import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowLeft, ArrowUp, Globe, Trash2, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/api/client';
import { sellerApi } from '@/api/seller.api';
import { Badge, Button, ErrorState, PageLoader } from '@/components/ui';
import { resolveAssetUrl } from '@/lib/utils';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/webm']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

export function SellerPropertyMediaPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [dragging, setDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [pendingPreviews, setPendingPreviews] = useState<Array<{ name: string; url: string; type: 'IMAGE' | 'VIDEO' }>>([]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['seller', 'property', id],
    queryFn: () => sellerApi.getProperty(id!),
    enabled: Boolean(id)
  });

  const uploadMutation = useMutation({
    mutationFn: (files: File[]) =>
      sellerApi.uploadMedia(id!, files, (pct) => setUploadProgress(pct)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seller', 'property', id] });
      toast.success('Media uploaded successfully');
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Upload failed')),
    onSettled: () => {
      setUploadProgress(null);
      setPendingPreviews((prev) => {
        for (const p of prev) URL.revokeObjectURL(p.url);
        return [];
      });
    }
  });

  const reorderMutation = useMutation({
    mutationFn: (items: Array<{ id: string; order: number }>) =>
      sellerApi.reorderMedia(id!, items),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seller', 'property', id] });
      toast.success('Media order saved');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const deleteMutation = useMutation({
    mutationFn: (mediaId: string) => sellerApi.deleteMedia(mediaId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seller', 'property', id] });
      toast.success('Media deleted');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const publishMutation = useMutation({
    mutationFn: (listingId: string) => sellerApi.publishListing(listingId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seller'] });
      toast.success('Listing published!');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const unpublishMutation = useMutation({
    mutationFn: (listingId: string) => sellerApi.unpublishListing(listingId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seller'] });
      toast.success('Listing unpublished');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  if (isLoading) return <PageLoader />;
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />;

  const mediaList = [...data.media].sort((a, b) => a.order - b.order);
  const imageCount = mediaList.filter((m) => m.type === 'IMAGE').length;

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const valid: File[] = [];
    const previews: Array<{ name: string; url: string; type: 'IMAGE' | 'VIDEO' }> = [];

    for (const file of Array.from(fileList)) {
      const isImage = ALLOWED_IMAGE_TYPES.has(file.type);
      const isVideo = ALLOWED_VIDEO_TYPES.has(file.type);
      if (!isImage && !isVideo) {
        toast.error(`Skipped "${file.name}": only JPEG, PNG, WebP, MP4, WebM allowed.`);
        continue;
      }
      if (isImage && file.size > MAX_IMAGE_BYTES) {
        toast.error(`Skipped "${file.name}": images must be 5 MB or smaller.`);
        continue;
      }
      if (isVideo && file.size > MAX_VIDEO_BYTES) {
        toast.error(`Skipped "${file.name}": videos must be 50 MB or smaller.`);
        continue;
      }
      valid.push(file);
      previews.push({
        name: file.name,
        url: URL.createObjectURL(file),
        type: isImage ? 'IMAGE' : 'VIDEO'
      });
    }

    if (valid.length === 0) return;
    setPendingPreviews(previews);
    setUploadProgress(0);
    uploadMutation.mutate(valid);
  };

  const moveItem = (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= mediaList.length) return;
    const copy = [...mediaList];
    const tmp = copy[idx];
    copy[idx] = copy[targetIdx];
    copy[targetIdx] = tmp;
    reorderMutation.mutate(copy.map((item, order) => ({ id: item.id, order })));
  };

  return (
    <div className="space-y-6">
      <Link
        to="/dashboard/seller/properties"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-gold"
      >
        <ArrowLeft className="h-4 w-4" /> Back to My Properties
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Media & Publishing</p>
          <h1 className="mt-1 font-display text-4xl font-semibold text-ink">{data.property.title}</h1>
          <div className="mt-2 flex items-center gap-2">
            <Badge
              variant={
                data.listing?.status === 'PUBLISHED'
                  ? 'success'
                  : data.listing?.status === 'FLAGGED'
                    ? 'danger'
                    : 'warning'
              }
            >
              {data.listing?.status ?? 'DRAFT'}
            </Badge>
            <span className="text-xs text-ink-muted">{imageCount} image(s) · {mediaList.length - imageCount} video(s)</span>
          </div>
        </div>

        {data.listing && (
          data.listing.status === 'PUBLISHED' ? (
            <Button
              variant="outline"
              isLoading={unpublishMutation.isPending}
              onClick={() => unpublishMutation.mutate(data.listing!.id)}
            >
              Unpublish Listing
            </Button>
          ) : (
            <Button
              variant="gold"
              disabled={data.listing.status === 'FLAGGED'}
              isLoading={publishMutation.isPending}
              onClick={() => publishMutation.mutate(data.listing!.id)}
            >
              <Globe className="h-4 w-4" /> Publish Listing
            </Button>
          )
        )}
      </div>

      {/* Dropzone */}
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 text-center transition ${
          dragging ? 'border-gold bg-gold-soft/40' : 'border-stone-border bg-sand hover:border-gold/60'
        }`}
      >
        <UploadCloud className="mb-3 h-10 w-10 text-gold" />
        <p className="text-sm font-semibold text-ink">
          {uploadMutation.isPending ? 'Uploading media...' : 'Drag & drop photos or videos here, or click to browse'}
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          Images: JPEG, PNG, WebP (max 5 MB) · Videos: MP4, WebM (max 50 MB) · At least 1 image required to publish.
        </p>
        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </label>

      {uploadProgress !== null && (
        <div className="space-y-2 rounded-2xl border border-stone-border bg-sand p-4">
          <div className="flex justify-between text-xs font-semibold text-ink">
            <span>Uploading {pendingPreviews.length} file(s)...</span>
            <span>{uploadProgress}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-cream">
            <div
              className="h-full rounded-full bg-gold transition-all"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {pendingPreviews.map((p) =>
              p.type === 'IMAGE' ? (
                <img key={p.url} src={p.url} alt={p.name} className="h-12 w-12 rounded-lg object-cover opacity-80" />
              ) : (
                <div key={p.url} className="flex h-12 items-center rounded-lg bg-cream px-2.5 text-[11px] text-ink-muted">
                  {p.name}
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* Media Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {mediaList.map((item, idx) => (
          <div
            key={item.id}
            className="overflow-hidden rounded-2xl border border-stone-border bg-sand shadow-soft"
          >
            {item.type === 'IMAGE' ? (
              <img
                src={resolveAssetUrl(item.url) ?? ''}
                alt={`Property media ${idx + 1}`}
                className="h-44 w-full object-cover"
              />
            ) : (
              <video src={resolveAssetUrl(item.url) ?? ''} controls className="h-44 w-full bg-black" />
            )}
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <Badge variant={idx === 0 && item.type === 'IMAGE' ? 'gold' : 'neutral'}>
                  {idx === 0 && item.type === 'IMAGE' ? 'Cover' : `#${idx + 1}`}
                </Badge>
                <span className="text-[11px] font-medium text-ink-muted">{item.type}</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0 || reorderMutation.isPending}
                  onClick={() => moveItem(idx, -1)}
                  className="rounded p-1 hover:bg-cream disabled:opacity-40"
                  aria-label="Move up"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === mediaList.length - 1 || reorderMutation.isPending}
                  onClick={() => moveItem(idx, 1)}
                  className="rounded p-1 hover:bg-cream disabled:opacity-40"
                  aria-label="Move down"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(item.id)}
                  className="rounded p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                  aria-label="Delete media"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
