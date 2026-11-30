import React from 'react';
import { Metadata } from 'next';
import prisma from '@/lib/prisma';
import ContactSection from '@/components/sections/ContactSection';
import GoogleMapsSection from '@/components/sections/GoogleMapsSection';


const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://aurvellaflorist.id';

export const metadata: Metadata = {
  title: 'Kontak & Lokasi Workshop Florist Bandung | Aurvella Florist',
  description:
    'Hubungi Customer Service Aurvella Florist Bandung via WhatsApp 24 Jam 0857-7018-7018 untuk konsultasi dan pemesanan standing flower kilat. Kunjungi workshop resmi di Jl. Jamrud No.16 Arcamanik, Kota Bandung.',
  alternates: {
    canonical: '/kontak',
  },
  openGraph: {
    title: 'Kontak & Lokasi Workshop - Aurvella Florist Bandung',
    description:
      'Konsultasi 24 jam & pemesanan standing flower kilat same day delivery ke seluruh Kota Bandung.',
    url: `${siteUrl}/kontak`,
    siteName: 'Aurvella Florist Bandung',
    locale: 'id_ID',
    type: 'website',
    images: [`${siteUrl}/images/hero-banner-2.png`],
  },
  twitter: {
    card: 'summary_large_image',
    site: '@aurvellaflorist',
    creator: '@aurvellaflorist',
    title: 'Kontak & Lokasi Workshop - Aurvella Florist Bandung',
    description:
      'Konsultasi 24 jam & pemesanan standing flower kilat same day delivery ke seluruh Kota Bandung.',
    images: [`${siteUrl}/images/hero-banner-2.png`],
  },
};

export default async function ContactPage() {
  const settings = await prisma.siteSetting.findMany();
  const settingsMap = settings.reduce((acc, curr) => {
    acc[curr.key] = curr.value;
    return acc;
  }, {} as Record<string, string>);

  const whatsappNumber = settingsMap.whatsapp_international || '6285770187018';

  const jsonLdBreadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Beranda',
        item: siteUrl,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Kontak & Lokasi Workshop',
        item: `${siteUrl}/kontak`,
      },
    ],
  };

  return (
    <div className="py-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdBreadcrumb) }}
      />
      <ContactSection
        whatsappNumber={whatsappNumber}
        address={settingsMap.address}
        serviceHours={settingsMap.service_hours}
        instagramUrl={settingsMap.instagram_url}
        shopeeUrl={settingsMap.shopee_url}
        tiktokUrl={settingsMap.tiktok_url}
      />
      <GoogleMapsSection
        address={settingsMap.address}
        mapsEmbedUrl={settingsMap.maps_embed_url}
        mapsDirectionUrl={settingsMap.maps_direction_url}
      />
    </div>
  );
}
