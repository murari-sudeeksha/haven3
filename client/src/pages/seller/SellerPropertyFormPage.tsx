import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { getApiErrorMessage } from '@/api/client';
import { sellerApi } from '@/api/seller.api';
import { Button, Input, PageLoader } from '@/components/ui';

const AMENITY_CHOICES = [
  'Gym',
  'Parking',
  'Pool',
  'Security',
  'Lift',
  'Power Backup',
  'Clubhouse',
  'Garden',
  'CCTV',
  'Wifi'
];

const propertyFormSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(180),
  description: z.string().trim().max(5000).optional(),
  type: z.string().trim().min(2, 'Property type is required'),
  price: z.coerce.number().positive('Price must be greater than 0'),
  bedrooms: z.coerce.number().int().min(0).max(50).optional(),
  bathrooms: z.coerce.number().min(0).max(50).optional(),
  area_sqft: z.coerce.number().positive().optional(),
  address: z.string().trim().optional(),
  city: z.string().trim().optional(),
  state: z.string().trim().optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional()
});

type PropertyFormValues = z.infer<typeof propertyFormSchema>;

export function SellerPropertyFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [loadingInitial, setLoadingInitial] = useState(isEdit);
  const [amenities, setAmenities] = useState<string[]>(['Parking', 'Security']);
  const [geocoding, setGeocoding] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm<PropertyFormValues>({
    resolver: zodResolver(propertyFormSchema),
    defaultValues: {
      type: 'APARTMENT',
      bedrooms: 3,
      bathrooms: 2
    }
  });

  useEffect(() => {
    if (!id) return;
    sellerApi
      .getProperty(id)
      .then((res) => {
        const p = res.property;
        reset({
          title: p.title,
          description: p.description ?? '',
          type: p.type,
          price: Number(p.price),
          bedrooms: p.bedrooms ?? undefined,
          bathrooms: p.bathrooms ?? undefined,
          area_sqft: p.area_sqft ?? undefined,
          address: p.address ?? '',
          city: p.city ?? '',
          state: p.state ?? '',
          lat: p.lat ?? undefined,
          lng: p.lng ?? undefined
        });
        setAmenities(p.amenities ?? []);
      })
      .catch((err) => {
        toast.error(getApiErrorMessage(err));
        navigate('/dashboard/seller/properties');
      })
      .finally(() => setLoadingInitial(false));
  }, [id, reset, navigate]);

  const toggleAmenity = (item: string) => {
    setAmenities((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item]
    );
  };

  const handleGeocode = async () => {
    const address = getValues('address');
    const city = getValues('city');
    const state = getValues('state');
    if (!address || address.length < 3) {
      toast.info('Enter an address first to auto-fill coordinates');
      return;
    }
    setGeocoding(true);
    try {
      const result = await sellerApi.geocodeAddress({ address, city, state });
      setValue('lat', result.lat);
      setValue('lng', result.lng);
      toast.success('Coordinates populated (mock geocoder)');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setGeocoding(false);
    }
  };

  const onSubmit = async (values: PropertyFormValues) => {
    const payload = {
      ...values,
      description: values.description || null,
      address: values.address || null,
      city: values.city || null,
      state: values.state || null,
      amenities
    };
    try {
      if (isEdit && id) {
        await sellerApi.updateProperty(id, payload);
        toast.success('Property updated');
        navigate('/dashboard/seller/properties');
      } else {
        const created = await sellerApi.createProperty(payload);
        toast.success('Property created as DRAFT! Upload at least 1 image to publish.');
        navigate(`/dashboard/seller/properties/${created.property.id}/media`);
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  if (loadingInitial) return <PageLoader />;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link
        to="/dashboard/seller/properties"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-gold"
      >
        <ArrowLeft className="h-4 w-4" /> Back to My Properties
      </Link>

      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
          {isEdit ? 'Edit Listing' : 'New Draft Listing'}
        </p>
        <h1 className="mt-1 font-display text-4xl font-semibold text-ink">
          {isEdit ? 'Update Property Details' : 'Create a New Property'}
        </h1>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-6 rounded-2xl border border-stone-border bg-sand p-6 shadow-soft sm:p-8"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Input
              label="Property Title"
              placeholder="3 BHK Sky Residence in Gachibowli"
              error={errors.title?.message}
              {...register('title')}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Property Type
            </label>
            <select
              className="h-11 w-full rounded-xl border border-stone-border bg-ivory px-4 text-sm text-ink focus:border-gold focus:outline-none"
              {...register('type')}
            >
              <option value="APARTMENT">Apartment</option>
              <option value="VILLA">Villa</option>
              <option value="HOUSE">House</option>
              <option value="PENTHOUSE">Penthouse</option>
              <option value="PLOT">Plot</option>
            </select>
          </div>

          <Input
            label="Price (INR)"
            type="number"
            placeholder="8000000"
            error={errors.price?.message}
            {...register('price')}
          />

          <Input label="Bedrooms" type="number" error={errors.bedrooms?.message} {...register('bedrooms')} />
          <Input label="Bathrooms" type="number" step="0.5" error={errors.bathrooms?.message} {...register('bathrooms')} />
          <Input label="Area (sq.ft)" type="number" error={errors.area_sqft?.message} {...register('area_sqft')} />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Description
          </label>
          <textarea
            rows={4}
            placeholder="Describe natural light, layout, metro proximity, builder reputation..."
            className="w-full rounded-xl border border-stone-border bg-ivory p-3.5 text-sm text-ink focus:border-gold focus:outline-none"
            {...register('description')}
          />
        </div>

        <div className="space-y-4 border-t border-stone-border pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold text-ink">Location</h2>
            <Button type="button" variant="outline" size="sm" isLoading={geocoding} onClick={handleGeocode}>
              <MapPin className="h-3.5 w-3.5 text-gold" /> Auto-fill Coordinates (Mock)
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-3">
              <Input label="Street Address" placeholder="Financial District Road" {...register('address')} />
            </div>
            <Input label="City" placeholder="Hyderabad" {...register('city')} />
            <Input label="State" placeholder="Telangana" {...register('state')} />
            <div className="grid grid-cols-2 gap-2">
              <Input label="Latitude" type="number" step="any" {...register('lat')} />
              <Input label="Longitude" type="number" step="any" {...register('lng')} />
            </div>
          </div>
        </div>

        <div className="space-y-3 border-t border-stone-border pt-5">
          <h2 className="font-display text-2xl font-semibold text-ink">Amenities</h2>
          <div className="flex flex-wrap gap-2">
            {AMENITY_CHOICES.map((item) => {
              const active = amenities.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleAmenity(item)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'border-gold bg-gold text-white'
                      : 'border-stone-border bg-ivory text-ink-muted hover:border-gold'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4">
          <Link to="/dashboard/seller/properties">
            <Button type="button" variant="ghost">Cancel</Button>
          </Link>
          <Button type="submit" variant="gold" size="lg" isLoading={isSubmitting}>
            {isEdit ? 'Save Changes' : 'Create Draft & Add Media →'}
          </Button>
        </div>
      </form>
    </div>
  );
}
