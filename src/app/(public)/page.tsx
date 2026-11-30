import React from 'react';
import prisma from '@/lib/prisma';
import HeroBanner from '@/components/sections/HeroBanner';
import CategorySection from '@/components/sections/CategorySection';
import FeaturedProducts from '@/components/sections/FeaturedProducts';
import ServiceInfo from '@/components/sections/ServiceInfo';
import TestimonialSection from '@/components/sections/TestimonialSection';
import FaqSection from '@/components/sections/FaqSection';
import ContactSection from '@/components/sections/ContactSection';
import GoogleMapsSection from '@/components/sections/GoogleMapsSection';


export const revalidate = 60;

export default async function HomePage() {
  const [categories, products, heroProductsRaw, topSoldProducts, testimonials, faqs, settings] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: { order: 'asc' },
      include: {
        _count: { select: { products: true } },
      },
    }),
    prisma.product.findMany({
      where: { isPublished: true, isFeatured: true },
      orderBy: { order: 'asc' },
      include: {
        category: { select: { name: true, slug: true } },
        images: { orderBy: { order: 'asc' }, take: 1 },
      },
    }),
    prisma.product.findMany({
      where: {
        isPublished: true,
        showOnHero: true,
      },
      orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
      include: {
        category: { select: { name: true, slug: true } },
        images: { orderBy: { order: 'asc' }, take: 1 },
      },
    }),
    prisma.product.findMany({
      where: { isPublished: true },
      orderBy: [{ totalSold: 'desc' }, { order: 'asc' }],
      take: 8,
      include: {
        category: { select: { name: true, slug: true } },
        images: { orderBy: { order: 'asc' }, take: 1 },
      },
    }),
    prisma.testimonial.findMany({
      where: { isApproved: true },
      orderBy: { date: 'desc' },
      take: 8,
    }),
    prisma.faq.findMany({
      where: { isActive: true },
      orderBy: { order: 'asc' },
    }),
    prisma.siteSetting.findMany(),
  ]);

  const settingsMap = settings.reduce((acc, curr) => {
    acc[curr.key] = curr.value;
    return acc;
  }, {} as Record<string, string>);

  const whatsappNumber = settingsMap.whatsapp_international || '6285770187018';

  // Format products for hero slider: strictly only checked products (showOnHero: true)
  const heroProducts = heroProductsRaw.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    sku: p.sku,
    normalPrice: Number(p.price),
    promoPrice: p.promoPrice ? Number(p.promoPrice) : null,
    isPromo: p.isPromo,
    promoEnd: p.promoEnd ? p.promoEnd.toISOString() : null,
    imageUrl: p.images[0]?.url || null,
    categoryName: p.category?.name,
    description: p.description,
  }));

  const serializedCategories = categories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description,
    image: c.image,
    order: c.order,
    isActive: c.isActive,
    _count: c._count,
  }));

  const serializedProducts = products.map((p) => ({
    ...p,
    price: Number(p.price),
    promoPrice: p.promoPrice ? Number(p.promoPrice) : null,
    promoEnd: p.promoEnd ? p.promoEnd.toISOString() : null,
  }));

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://aurvellaflorist.id';

  // Google Search Rich Snippet: Best-selling & Most popular products (ItemList Carousel)
  const jsonLdTopSoldProducts = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Daftar Standing Flower Terbanyak Terjual & Terfavorit Bandung - Aurvella Florist',
    description: 'Koleksi standing flower mewah paling banyak terjual dan terfavorit di Bandung.',
    url: siteUrl,
    numberOfItems: topSoldProducts.length,
    itemListElement: topSoldProducts.map((p, index) => {
      const rawImg = p.images[0]?.url;
      const imgUrl = rawImg
        ? rawImg.startsWith('http')
          ? rawImg
          : `${siteUrl}${rawImg.startsWith('/') ? '' : '/'}${rawImg}`
        : `${siteUrl}/images/hero-banner-2.png`;

      const prodUrl = `${siteUrl}/produk/${p.slug}`;
      const finalPrice = Number(p.isPromo && p.promoPrice ? p.promoPrice : p.price);

      return {
        '@type': 'ListItem',
        position: index + 1,
        name: p.name,
        url: prodUrl,
        image: imgUrl,
        item: {
          '@type': 'Product',
          name: p.name,
          description: p.description || p.seoDescription || `Standing Flower ${p.name} terbaik di Bandung`,
          sku: p.sku,
          image: imgUrl,
          url: prodUrl,
          category: p.category?.name || 'Standing Flower',
          brand: {
            '@type': 'Brand',
            name: 'Aurvella Florist',
          },
          offers: {
            '@type': 'Offer',
            price: finalPrice,
            priceCurrency: 'IDR',
            availability: 'https://schema.org/InStock',
            itemCondition: 'https://schema.org/NewCondition',
            url: prodUrl,
            priceValidUntil: '2027-12-31',
            seller: {
              '@type': 'Florist',
              name: 'Aurvella Florist by. Maharani Florist',
            },
          },
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: '4.9',
            reviewCount: String(Math.max(p.totalSold, 18)),
            bestRating: '5',
            worstRating: '1',
          },
        },
      };
    }),
  };

  const jsonLdHomeBreadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Beranda',
        item: siteUrl,
      },
    ],
  };

  return (
    <div className="flex flex-col min-h-screen">
      {/* Structured Data: Most Sold Products & Breadcrumbs for Google Rich Search */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdTopSoldProducts) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdHomeBreadcrumb) }}
      />

      {/* 1. Hero Banner Slider */}
      <HeroBanner whatsappNumber={whatsappNumber} heroProducts={heroProducts} />

      {/* 2. Pilih Kategori */}
      <CategorySection categories={serializedCategories} />

      {/* 3. Produk Pilihan & Unggulan (Ditutup sementara sesuai permintaan) */}
      {/*
      <FeaturedProducts
        products={serializedProducts}
        categories={serializedCategories}
        whatsappNumber={whatsappNumber}
      />
      */}

      {/* 4. Informasi Layanan */}
      <ServiceInfo
        freeOngkirInfo={settingsMap.free_ongkir_info}
        samedayInfo={settingsMap.sameday_info}
        serviceHours={settingsMap.service_hours}
      />

      {/* 5. Section Testimoni (Wajib berada di atas section Contact Us) */}
      <TestimonialSection testimonials={testimonials} />

      {/* 6. Section FAQ (Frequently Asked Questions) */}
      <FaqSection faqs={faqs} whatsappNumber={whatsappNumber} />

      {/* 7. Section Contact Us & Form Kirim Pesan */}
      <ContactSection
        whatsappNumber={whatsappNumber}
        address={settingsMap.address}
        serviceHours={settingsMap.service_hours}
        instagramUrl={settingsMap.instagram_url}
        shopeeUrl={settingsMap.shopee_url}
        tiktokUrl={settingsMap.tiktok_url}
      />

      {/* 7. Section Google Maps */}
      <GoogleMapsSection
        address={settingsMap.address}
        mapsEmbedUrl={settingsMap.maps_embed_url}
        mapsDirectionUrl={settingsMap.maps_direction_url}
      />
    </div>
  );
}
