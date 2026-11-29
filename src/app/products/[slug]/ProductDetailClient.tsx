'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { useCart } from '@/components/cart/CartProvider'
import { useToast } from '@/components/ui/ToastProvider'
import ProductCard from '@/components/products/ProductCard'
import type { Product, Review, ProductVariant, SubscriptionPlan } from '@/types'
import { formatPrice, formatDate } from '@/lib/utils'
import { ShoppingCart, Heart, Star, Check, Package, Truck, Zap, X, ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

interface PackSibling { id: number; name: string; slug: string; price: string; sale_price: string | null; pack_format: string }

interface Props {
  product: Product
  reviews: Review[]
  related: Product[]
  variants: ProductVariant[]
  packSiblings?: PackSibling[]
}

export default function ProductDetailClient({ product, reviews, related, variants, packSiblings = [] }: Props) {
  const { data: session } = useSession()
  const router = useRouter()
  const { addItem } = useCart()
  const { toast } = useToast()

  const [activeImage, setActiveImage] = useState(0)
  const minQty = product.min_order_qty ?? 1
  const [qty, setQty] = useState(minQty)
  // Size/color variant state
  const hasSizes = variants.some((v) => v.options?.size)
  const sizes = hasSizes ? [...new Set(variants.map((v) => v.options?.size).filter(Boolean))] as string[] : []
  const [selectedSize, setSelectedSize] = useState<string | null>(sizes[0] ?? null)
  const variantsForSize = selectedSize ? variants.filter((v) => v.options?.size === selectedSize) : variants
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(
    variants.length > 0 ? (variantsForSize.find((v) => v.stock > 0) ?? variantsForSize[0] ?? variants[0]) : null
  )

  // Subscription state — plans are always the primary buying option when available
  const [plans, setPlans] = useState<SubscriptionPlan[]>([])
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null)

  useEffect(() => {
    fetch(`/api/products/${product.id}/subscription-plans`)
      .then((r) => r.json())
      .then((d) => {
        if (d.plans?.length) {
          setPlans(d.plans)
          setSelectedPlan(d.plans[0])
        }
      })
      .catch(() => {})
  }, [product.id])

  // Track recently viewed in localStorage
  useEffect(() => {
    try {
      const key = 'nf_recently_viewed'
      const stored: number[] = JSON.parse(localStorage.getItem(key) ?? '[]')
      const updated = [product.id, ...stored.filter((id) => id !== product.id)].slice(0, 10)
      localStorage.setItem(key, JSON.stringify(updated))
    } catch {}
  }, [product.id])
  const [activeTab, setActiveTab] = useState<'description' | 'ingredients' | 'how_to_use' | 'reviews'>('description')
  const [reviewForm, setReviewForm] = useState({ rating: 0, comment: '' })
  const [reviewImages, setReviewImages] = useState<string[]>([])
  const [uploadingReviewImg, setUploadingReviewImg] = useState(false)
  const [submittingReview, setSubmittingReview] = useState(false)
  const [wishlisted, setWishlisted] = useState(false)
  const [lightboxOpen, setLightboxOpen] = useState(false)

  const images = product.images?.length ? product.images : ['/images/placeholder.png']

  // When variant selected, use its price/stock; fall back to product
  const effectivePrice = Number(selectedVariant?.price ?? product.price)
  const rawSalePrice = selectedVariant !== null
    ? (selectedVariant.sale_price ?? (selectedVariant.price !== null ? null : product.sale_price))
    : product.sale_price
  const effectiveSalePrice = rawSalePrice != null ? Number(rawSalePrice) : null
  const effectiveStock = selectedVariant !== null ? selectedVariant.stock : product.stock

  const subscribePrice = selectedPlan ? Number(selectedPlan.price) : null
  const displayPrice = subscribePrice ?? (effectiveSalePrice ?? effectivePrice)
  const displayOriginalPrice = subscribePrice ? (effectiveSalePrice ?? effectivePrice) : effectivePrice
  const hasDiscount = displayPrice < displayOriginalPrice
  const discountPct = hasDiscount ? Math.round(((displayOriginalPrice - displayPrice) / displayOriginalPrice) * 100) : 0

  function handleAddToCart() {
    if (effectiveStock <= 0) return
    addItem({
      product_id: product.id,
      name: product.name,
      slug: product.slug,
      image: images[0],
      price: effectivePrice,
      sale_price: subscribePrice ?? effectiveSalePrice ?? undefined,
      quantity: qty,
      stock: effectiveStock,
      variant_id: selectedVariant?.id,
      variant_label: selectedVariant?.label,
      subscription_plan_id: selectedPlan?.id,
      subscription_months: selectedPlan?.duration_months,
      subscription_label: selectedPlan?.label,
      custom_gst_rate: product.custom_gst_rate != null ? Number(product.custom_gst_rate) : null,
    })
    const sub = selectedPlan ? ` — ${selectedPlan.label}` : ''
    toast(`${product.name}${selectedVariant ? ` (${selectedVariant.label})` : ''}${sub} added to cart!`)
  }

  async function toggleWishlist() {
    if (!session?.user?.id) { toast('Sign in to save to wishlist', 'info'); return }
    if (wishlisted) {
      await fetch('/api/wishlist', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ product_id: product.id }) })
      setWishlisted(false)
      toast('Removed from wishlist')
    } else {
      await fetch('/api/wishlist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ product_id: product.id }) })
      setWishlisted(true)
      toast('Added to wishlist!')
    }
  }

  async function uploadReviewImage(file: File) {
    if (reviewImages.length >= 3) { toast('Maximum 3 images per review', 'error'); return }
    setUploadingReviewImg(true)
    const form = new FormData()
    form.append('file', file)
    const res = await fetch('/api/upload/review', { method: 'POST', body: form })
    const data = await res.json()
    setUploadingReviewImg(false)
    if (data.url) setReviewImages((prev) => [...prev, data.url])
    else toast(data.error ?? 'Upload failed', 'error')
  }

  async function submitReview(e: React.FormEvent) {
    e.preventDefault()
    if (!session?.user?.id) { toast('Sign in to leave a review', 'info'); return }
    if (!reviewForm.rating) { toast('Please select a rating', 'error'); return }
    setSubmittingReview(true)
    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ product_id: product.id, rating: reviewForm.rating, comment: reviewForm.comment, images: reviewImages }),
    })
    setSubmittingReview(false)
    if (res.ok) {
      toast('Review submitted!')
      setReviewForm({ rating: 0, comment: '' })
      setReviewImages([])
    } else {
      toast('Failed to submit review', 'error')
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-brand-gray mb-6">
        <Link href="/" className="hover:text-primary">Home</Link>
        <span>/</span>
        <Link href="/shop" className="hover:text-primary">Shop</Link>
        {product.category_name && (
          <>
            <span>/</span>
            <Link href={`/shop?category=${product.category_slug}`} className="hover:text-primary">{product.category_name}</Link>
          </>
        )}
        <span>/</span>
        <span className="text-brand-dark truncate max-w-48">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 mb-12">
        {/* Image gallery */}
        <div>
          <div
            className="relative h-96 bg-brand-light rounded-2xl overflow-hidden mb-3 cursor-zoom-in"
            onClick={() => setLightboxOpen(true)}
          >
            <img
              src={images[activeImage]}
              alt={product.name}
              className="absolute inset-0 w-full h-full object-contain p-6"
            />
            {hasDiscount && (
              <span className="absolute top-4 left-4 bg-primary text-white text-sm font-bold px-3 py-1 rounded-lg">
                {discountPct}% OFF
              </span>
            )}
            <span className="absolute bottom-3 right-3 bg-black/30 text-white text-xs px-2 py-1 rounded-lg">
              🔍 Tap to zoom
            </span>
          </div>

          {/* Lightbox */}
          {lightboxOpen && (
            <div
              className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center"
              onClick={() => setLightboxOpen(false)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setLightboxOpen(false)
                if (e.key === 'ArrowRight') setActiveImage((a) => (a + 1) % images.length)
                if (e.key === 'ArrowLeft') setActiveImage((a) => (a - 1 + images.length) % images.length)
              }}
              tabIndex={0}
              // eslint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role
              role="dialog"
              aria-modal="true"
            >
              <button
                className="absolute top-4 right-4 text-white bg-black/40 rounded-full p-2 hover:bg-black/70 transition-colors"
                onClick={() => setLightboxOpen(false)}
                aria-label="Close"
              >
                <X size={24} />
              </button>
              {images.length > 1 && (
                <>
                  <button
                    className="absolute left-4 text-white bg-black/40 rounded-full p-2 hover:bg-black/70 transition-colors"
                    onClick={(e) => { e.stopPropagation(); setActiveImage((a) => (a - 1 + images.length) % images.length) }}
                    aria-label="Previous image"
                  >
                    <ChevronLeft size={28} />
                  </button>
                  <button
                    className="absolute right-14 text-white bg-black/40 rounded-full p-2 hover:bg-black/70 transition-colors"
                    onClick={(e) => { e.stopPropagation(); setActiveImage((a) => (a + 1) % images.length) }}
                    aria-label="Next image"
                  >
                    <ChevronRight size={28} />
                  </button>
                </>
              )}
              <img
                src={images[activeImage]}
                alt={product.name}
                className="max-h-[90vh] max-w-[90vw] object-contain select-none"
                onClick={(e) => e.stopPropagation()}
              />
              {images.length > 1 && (
                <div className="absolute bottom-4 flex gap-2">
                  {images.map((_, i) => (
                    <button
                      key={i}
                      onClick={(e) => { e.stopPropagation(); setActiveImage(i) }}
                      className={`w-2 h-2 rounded-full transition-colors ${i === activeImage ? 'bg-white' : 'bg-white/40'}`}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {images.map((img, i) => (
                <button key={i} onClick={() => setActiveImage(i)}
                  className={cn('flex-shrink-0 w-16 h-16 rounded-xl border-2 overflow-hidden bg-brand-light transition-all',
                    activeImage === i ? 'border-primary' : 'border-gray-200')}>
                  <img src={img} alt={`${product.name} – image ${i + 1}`} className="object-contain p-1 w-full h-full" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product info */}
        <div>
          {product.category_name && (
            <span className="text-xs font-semibold uppercase tracking-widest text-brand-gray">{product.category_name}</span>
          )}
          <h1 className="text-3xl font-bold text-brand-dark mt-1 mb-2">{product.name}</h1>

          {product.flavor && (
            <p className="text-sm text-brand-gray mb-3">Flavor: <span className="font-medium text-brand-dark">{product.flavor}</span></p>
          )}

          {/* Rating */}
          {Number(product.avg_rating) > 0 && (
            <div className="flex items-center gap-2 mb-4">
              <div className="flex">
                {[1,2,3,4,5].map((s) => (
                  <Star key={s} size={16} className={cn(s <= Math.round(Number(product.avg_rating)) ? 'text-yellow-400 fill-yellow-400' : 'text-gray-200')} />
                ))}
              </div>
              <span className="text-sm text-brand-gray">{Number(product.avg_rating).toFixed(1)} ({product.review_count} reviews)</span>
            </div>
          )}

          {/* Price */}
          <div className="flex items-baseline gap-3 mb-5">
            <span className="text-3xl font-bold text-brand-dark">{formatPrice(displayPrice)}</span>
            {hasDiscount && <span className="text-lg text-brand-gray line-through">{formatPrice(displayOriginalPrice)}</span>}
            {hasDiscount && <span className="text-sm font-semibold text-success">Save {formatPrice(displayOriginalPrice - displayPrice)}</span>}
          </div>

          {/* Short description */}
          {product.short_description && (
            <p className="text-brand-gray leading-relaxed mb-5">{product.short_description}</p>
          )}

          {/* Pack info */}
          {(product.pack_format || product.serving_size || minQty > 1) && (
            <div className="flex flex-wrap gap-3 mb-5">
              {product.pack_format && (
                <span className="inline-flex items-center gap-1.5 text-sm bg-primary-light text-primary px-3 py-1.5 rounded-full font-medium">
                  <Package size={13} />
                  {product.pack_format}
                </span>
              )}
              {product.serving_size && (
                <span className="inline-flex items-center gap-1.5 text-sm bg-gray-100 text-brand-dark px-3 py-1.5 rounded-full font-medium">
                  {product.serving_size}
                </span>
              )}
              {minQty > 1 && (
                <span className="inline-flex items-center gap-1.5 text-sm bg-amber-50 text-amber-700 px-3 py-1.5 rounded-full font-medium">
                  Min. order: {minQty}
                </span>
              )}
            </div>
          )}

          {/* Variant selector */}
          {variants.length > 0 && (
            <div className="mb-5 space-y-4">
              {/* Size selector */}
              {hasSizes && (
                <div>
                  <p className="text-sm font-semibold text-brand-dark mb-2">
                    Select {product.variant_label ?? 'Size'}:&nbsp;
                    <span className="font-normal text-brand-gray">{selectedSize}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {sizes.map((size) => {
                      const hasStock = variants.some((v) => v.options?.size === size && v.stock > 0)
                      return (
                        <button
                          key={size}
                          onClick={() => {
                            setSelectedSize(size)
                            const next = variants.filter((v) => v.options?.size === size)
                            const inStock = next.find((v) => v.stock > 0) ?? next[0]
                            if (inStock) { setSelectedVariant(inStock); setQty(1) }
                          }}
                          className={cn(
                            'px-4 py-2 rounded-xl border-2 text-sm font-medium transition-all',
                            selectedSize === size
                              ? 'border-primary bg-primary text-white'
                              : !hasStock
                                ? 'border-gray-200 text-gray-300 cursor-not-allowed opacity-50'
                                : 'border-gray-200 text-brand-dark hover:border-primary hover:text-primary'
                          )}
                        >
                          {size}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Color / variant selector for selected size */}
              {(() => {
                const pool = hasSizes ? variantsForSize : variants
                const hasColors = pool.some((v) => v.options?.color)
                if (hasColors) {
                  return (
                    <div>
                      {!hasSizes && (
                        <p className="text-sm font-semibold text-brand-dark mb-2">
                          Select {product.variant_label ?? 'Colour'}:&nbsp;
                          <span className="font-normal text-brand-gray">{selectedVariant?.label}</span>
                        </p>
                      )}
                      <div className="flex flex-wrap gap-3">
                        {pool.map((v) => {
                          const hex = v.options?.color!
                          const outOfStock = v.stock <= 0
                          return (
                            <div key={v.id} className="relative group">
                              <button
                                onClick={() => { if (!outOfStock) { setSelectedVariant(v); setQty(1) } }}
                                title={v.label}
                                className={cn(
                                  'w-9 h-9 rounded-full border-2 transition-all',
                                  selectedVariant?.id === v.id ? 'border-primary scale-110 shadow-md' : 'border-gray-200 hover:border-primary',
                                  outOfStock && 'opacity-40 cursor-not-allowed'
                                )}
                                style={{ background: hex }}
                              >
                                {outOfStock && (
                                  <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                    <span className="block w-full h-0.5 bg-gray-500 rotate-45" />
                                  </span>
                                )}
                              </button>
                              {outOfStock && (
                                <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 whitespace-nowrap text-xs bg-gray-800 text-white px-2 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                                  Out of stock
                                </span>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                }
                // Plain text variant buttons (no color)
                return (
                  <div>
                    {!hasSizes && (
                      <p className="text-sm font-semibold text-brand-dark mb-2">
                        Select {product.variant_label ?? 'Variant'}:&nbsp;
                        <span className="font-normal text-brand-gray">{selectedVariant?.label}</span>
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {pool.map((v) => (
                        <button
                          key={v.id}
                          onClick={() => { if (v.stock > 0) { setSelectedVariant(v); setQty(1) } }}
                          className={cn(
                            'px-4 py-2 rounded-xl border-2 text-sm font-medium transition-all',
                            selectedVariant?.id === v.id
                              ? 'border-primary bg-primary text-white'
                              : v.stock <= 0
                                ? 'border-gray-200 text-gray-300 line-through opacity-50 cursor-not-allowed'
                                : 'border-gray-200 text-brand-dark hover:border-primary hover:text-primary'
                          )}
                        >
                          {v.label}
                          {v.stock <= 0 && ' (sold out)'}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })()}
            </div>
          )}

          {/* Pack selector — shown when category has multiple pack sizes */}
          {packSiblings.length > 0 && (
            <div className="mb-5">
              <p className="text-sm font-semibold text-brand-dark mb-2">Choose Pack Size</p>
              <div className="flex flex-wrap gap-2">
                {packSiblings.map((s) => {
                  const isCurrent = s.slug === product.slug
                  const saleP = s.sale_price != null ? Number(s.sale_price) : null
                  const baseP = Number(s.price)
                  const displayP = saleP ?? baseP
                  const discP = saleP && saleP < baseP ? Math.round(((baseP - saleP) / baseP) * 100) : 0
                  return isCurrent ? (
                    <span key={s.id}
                      className="px-4 py-2.5 rounded-xl border-2 border-primary bg-primary text-white text-sm font-semibold flex items-center gap-1.5">
                      {s.pack_format}
                      <span className="opacity-80 text-xs">₹{displayP}</span>
                      {discP > 0 && <span className="bg-white/20 text-white text-xs px-1.5 py-0.5 rounded-full">{discP}% off</span>}
                    </span>
                  ) : (
                    <Link key={s.id} href={`/products/${s.slug}`}
                      className="px-4 py-2.5 rounded-xl border-2 border-gray-200 text-brand-dark text-sm font-medium hover:border-primary hover:text-primary transition-all flex items-center gap-1.5">
                      {s.pack_format}
                      <span className="text-brand-gray text-xs">₹{displayP}</span>
                      {discP > 0 && <span className="bg-green-50 text-green-700 text-xs px-1.5 py-0.5 rounded-full">{discP}% off</span>}
                    </Link>
                  )
                })}
              </div>
            </div>
          )}

          {/* Subscription Plans — always visible as primary buying options */}
          {plans.length > 0 && (
            <div className="mb-5">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-semibold text-brand-dark">Choose Your Plan</p>
                <span className="flex items-center gap-1 text-xs font-semibold text-primary bg-primary-light px-2.5 py-1 rounded-full">
                  <Zap size={11} /> Save up to 15%
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {plans.map((plan, idx) => {
                  const planPrice = Number(plan.price)
                  const planMrp = plan.mrp_price != null ? Number(plan.mrp_price) : null
                  const baseRef = planMrp ?? (effectiveSalePrice ?? effectivePrice)
                  const planDiscount = baseRef > planPrice ? Math.round(((baseRef - planPrice) / baseRef) * 100) : 0
                  const isSelected = selectedPlan?.id === plan.id
                  const isFeatured = idx === 1
                  return (
                    <button
                      key={plan.id}
                      onClick={() => setSelectedPlan(isSelected ? null : plan)}
                      className={cn(
                        'relative flex flex-col items-center p-4 rounded-2xl border-2 transition-all text-center',
                        isSelected
                          ? 'border-primary bg-primary text-white shadow-lg shadow-primary/20'
                          : isFeatured
                            ? 'border-primary/40 bg-primary/5 hover:border-primary text-brand-dark'
                            : 'border-gray-200 bg-white hover:border-primary text-brand-dark'
                      )}
                    >
                      {isFeatured && (
                        <span className={cn(
                          'absolute -top-2.5 left-1/2 -translate-x-1/2 text-xs font-bold px-3 py-0.5 rounded-full whitespace-nowrap',
                          isSelected ? 'bg-white text-primary' : 'bg-primary text-white'
                        )}>⭐ Most Popular</span>
                      )}
                      <span className="font-bold text-sm mt-1">{plan.label}</span>
                      {planMrp != null && planMrp > planPrice && (
                        <span className={cn('text-xs line-through mt-0.5', isSelected ? 'text-white/60' : 'text-brand-gray')}>
                          {formatPrice(planMrp)}
                        </span>
                      )}
                      <span className={cn('text-lg font-black mt-0.5', isSelected ? 'text-white' : 'text-brand-dark')}>
                        {formatPrice(planPrice)}
                      </span>
                      {planDiscount > 0 && (
                        <span className={cn(
                          'text-xs font-semibold mt-1 px-2 py-0.5 rounded-full',
                          isSelected ? 'bg-white/25 text-white' : 'bg-green-100 text-green-700'
                        )}>
                          {planDiscount}% off
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
              <p className="text-xs text-brand-gray mt-2.5 flex items-center gap-1">
                <Check size={12} className="text-success flex-shrink-0" />
                One-time payment · No auto-renewal · Cancel anytime
              </p>
            </div>
          )}

          {/* Stock */}
          <div className="flex items-center gap-2 mb-5">
            {effectiveStock > 0 ? (
              <>
                <span className="w-2 h-2 rounded-full bg-success" />
                <span className="text-sm text-success font-medium">
                  {effectiveStock <= 10 ? `Only ${effectiveStock} left!` : 'In Stock'}
                </span>
              </>
            ) : (
              <>
                <span className="w-2 h-2 rounded-full bg-danger" />
                <span className="text-sm text-danger font-medium">Out of Stock</span>
              </>
            )}
          </div>

          {/* Qty + Add to cart */}
          {effectiveStock > 0 && (
            <div className="flex gap-3 mb-4">
              <div className="flex items-center border-2 border-gray-200 rounded-xl overflow-hidden">
                <button onClick={() => setQty(Math.max(minQty, qty - 1))}
                  className="px-3 py-3 hover:bg-gray-50 text-brand-dark font-bold text-lg transition-colors">−</button>
                <span className="px-4 font-semibold text-brand-dark min-w-10 text-center">{qty}</span>
                <button onClick={() => setQty(Math.min(effectiveStock, qty + 1))}
                  className="px-3 py-3 hover:bg-gray-50 text-brand-dark font-bold text-lg transition-colors">+</button>
              </div>
              <button onClick={handleAddToCart}
                className="flex-1 flex items-center justify-center gap-2 bg-primary text-white py-3 rounded-xl font-semibold hover:bg-primary-dark transition-colors shadow-lg shadow-primary/20">
                <ShoppingCart size={18} />
                Add to Cart
              </button>
              <button onClick={toggleWishlist}
                className={cn('p-3 rounded-xl border-2 transition-colors', wishlisted ? 'border-primary bg-primary-light text-primary' : 'border-gray-200 hover:border-primary text-brand-gray hover:text-primary')}>
                <Heart size={18} fill={wishlisted ? 'currentColor' : 'none'} />
              </button>
            </div>
          )}

          <button
            onClick={() => { handleAddToCart(); router.push('/checkout') }}
            disabled={effectiveStock <= 0}
            className="w-full flex items-center justify-center gap-2 border-2 border-primary text-primary py-3 rounded-xl font-semibold hover:bg-primary-light transition-colors mb-5 disabled:opacity-50 disabled:cursor-not-allowed">
            Buy Now
          </button>

          {/* Trust badges */}
          <div className="grid grid-cols-2 gap-3 border-t border-gray-100 pt-5">
            <TrustBadge icon={<Package size={18} />} label="Secure Packaging" />
            <TrustBadge icon={<Truck size={18} />} label="Fast Delivery" />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-10">
        <div className="flex border-b border-gray-200 mb-6 overflow-x-auto">
          {[
            { key: 'description', label: 'Description' },
            { key: 'ingredients', label: 'Ingredients' },
            { key: 'how_to_use', label: 'How to Use' },
            { key: 'reviews', label: `Reviews (${product.review_count ?? 0})` },
          ].map((tab) => (
            <button key={tab.key}
              onClick={() => setActiveTab(tab.key as typeof activeTab)}
              className={cn('px-5 py-3 text-sm font-semibold border-b-2 -mb-px whitespace-nowrap transition-colors',
                activeTab === tab.key ? 'border-primary text-primary' : 'border-transparent text-brand-gray hover:text-brand-dark')}>
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'description' && (
          <div className="prose prose-sm max-w-none text-brand-dark leading-relaxed whitespace-pre-wrap">
            {product.description ?? 'No description available.'}
          </div>
        )}

        {activeTab === 'ingredients' && (
          <div className="text-brand-dark leading-relaxed whitespace-pre-wrap">
            {product.ingredients ?? 'Ingredient information not available.'}
          </div>
        )}

        {activeTab === 'how_to_use' && (
          <div className="text-brand-dark leading-relaxed whitespace-pre-wrap">
            {product.how_to_use ?? 'Usage instructions not available.'}
          </div>
        )}

        {activeTab === 'reviews' && (
          <div className="space-y-6">
            {/* Review form */}
            {session?.user && (
              <div className="bg-brand-light rounded-2xl p-5">
                <h3 className="font-semibold text-brand-dark mb-4">Write a Review</h3>
                <form onSubmit={submitReview} className="space-y-3">
                  <div>
                    <p className="text-sm text-brand-gray mb-2">Your Rating</p>
                    <div className="flex gap-1">
                      {[1,2,3,4,5].map((s) => (
                        <button key={s} type="button" onClick={() => setReviewForm((f) => ({ ...f, rating: s }))}>
                          <Star size={28} className={cn(s <= reviewForm.rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300 hover:text-yellow-300')} />
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    value={reviewForm.comment}
                    onChange={(e) => setReviewForm((f) => ({ ...f, comment: e.target.value }))}
                    placeholder="Share your experience with this product..."
                    rows={3}
                    className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-primary resize-none"
                  />
                  {/* Review image upload */}
                  <div>
                    <p className="text-xs text-brand-gray mb-1.5">Add photos (max 3, JPEG/PNG/WebP)</p>
                    <div className="flex flex-wrap gap-2">
                      {reviewImages.map((url, i) => (
                        <div key={i} className="relative w-16 h-16 rounded-lg overflow-hidden border border-gray-200">
                          <img src={url} alt={`Review photo ${i + 1}`} className="w-full h-full object-cover" />
                          <button type="button" onClick={() => setReviewImages((p) => p.filter((_, j) => j !== i))}
                            className="absolute top-0 right-0 bg-black/50 text-white text-xs w-4 h-4 flex items-center justify-center rounded-bl">×</button>
                        </div>
                      ))}
                      {reviewImages.length < 3 && (
                        <label className="w-16 h-16 border-2 border-dashed border-gray-200 rounded-lg flex items-center justify-center text-gray-300 hover:border-primary hover:text-primary cursor-pointer transition-colors text-xl">
                          {uploadingReviewImg ? '...' : '+'}
                          <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                            onChange={(e) => e.target.files?.[0] && uploadReviewImage(e.target.files[0])} />
                        </label>
                      )}
                    </div>
                  </div>
                  <button type="submit" disabled={submittingReview || !reviewForm.rating}
                    className="bg-primary text-white px-6 py-2.5 rounded-xl font-medium text-sm hover:bg-primary-dark disabled:opacity-50 transition-colors">
                    {submittingReview ? 'Submitting...' : 'Submit Review'}
                  </button>
                </form>
              </div>
            )}

            {/* Reviews list */}
            {reviews.length > 0 ? (
              <div className="space-y-4">
                {reviews.map((review) => (
                  <div key={review.id} className="bg-white border border-gray-100 rounded-2xl p-5">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-medium text-brand-dark">{review.user_name}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="flex">
                            {[1,2,3,4,5].map((s) => (
                              <Star key={s} size={13} className={cn(s <= review.rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-200')} />
                            ))}
                          </div>
                          {review.is_verified_purchase && (
                            <span className="flex items-center gap-1 text-xs text-success">
                              <Check size={11} /> Verified Purchase
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    {review.comment && <p className="text-sm text-brand-dark mt-2 leading-relaxed">{review.comment}</p>}
                    {review.images && review.images.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-3">
                        {review.images.map((url, i) => (
                          <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                            <img src={url} alt={`Review image ${i + 1}`} className="w-16 h-16 object-cover rounded-lg border border-gray-100 hover:opacity-80 transition-opacity" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-sm text-brand-gray py-6">No reviews yet. Be the first to review this product!</p>
            )}
          </div>
        )}
      </div>

      {/* Related products */}
      {related.length > 0 && (
        <div>
          <h2 className="text-2xl font-bold text-brand-dark mb-6">You Might Also Like</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {related.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </div>
      )}
    </div>
  )
}

function TrustBadge({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 text-center">
      <div className="w-10 h-10 rounded-full bg-primary-light text-primary flex items-center justify-center">{icon}</div>
      <span className="text-xs text-brand-gray font-medium">{label}</span>
    </div>
  )
}
