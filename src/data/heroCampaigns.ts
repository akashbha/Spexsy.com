import { INITIAL_SAMPLE_PRODUCTS } from './catalogData';
import { Product } from '../types/spexsy';

export interface HeroImageAsset {
  avif: string;
  webp: string;
  width: number;
  height: number;
}

export interface HeroCampaign {
  id: string;
  displayNumber: string;
  campaignName: string;
  productId: string;
  productFamily: string;
  productName: string;
  specs: string;
  route: string;
  desktopImage: HeroImageAsset;
  mobileImage: HeroImageAsset;
  altText: string;
  background: string;
  ambientRadial: string;
  primaryColor: string;
  accentColor: string;
  textColor: string;
  shadowRgba: string;
  swatchGradient: string;
}

function getProduct(id: string): Product {
  return (
    INITIAL_SAMPLE_PRODUCTS.find((p) => p.id === id) || INITIAL_SAMPLE_PRODUCTS[0]
  );
}

const prism = getProduct('spx-prism-01');
const solaris = getProduct('spx-solaris-04');
const pulse = getProduct('spx-pulse-screen');
const aura = getProduct('spx-aura-mint');

export const HERO_CAMPAIGNS: HeroCampaign[] = [
  {
    id: 'electric-cobalt',
    displayNumber: '01',
    campaignName: 'Electric Cobalt',
    productId: prism.id,
    productFamily: 'PRISM',
    productName: prism.name,
    specs: `${prism.shape} ${prism.material.toLowerCase()} · ${prism.weightGrams} g`,
    route: `/product/${prism.slug}`,
    desktopImage: {
      avif: '/eyewear/hero-prism-cobalt-820.avif',
      webp: '/eyewear/hero-prism-cobalt-820.webp',
      width: 820,
      height: 300,
    },
    mobileImage: {
      avif: '/eyewear/hero-prism-cobalt-640.avif',
      webp: '/eyewear/hero-prism-cobalt-640.webp',
      width: 640,
      height: 234,
    },
    altText:
      'SPEXSY Prism 01 Geometric eyewear in transparent Electric Cobalt bio-acetate shown at a dramatic three-quarter studio angle',
    background: '#C9D5FF',
    ambientRadial:
      'radial-gradient(ellipse 58% 58% at 64% 46%, rgba(255, 255, 255, 0.45) 0%, rgba(52, 72, 245, 0.08) 55%, transparent 78%)',
    primaryColor: '#3448F5',
    accentColor: '#1734D8',
    textColor: '#151515',
    shadowRgba: 'rgba(23, 52, 216, 0.24)',
    swatchGradient:
      'radial-gradient(circle at 32% 28%, #8BA2FF 0%, #3448F5 54%, #1734D8 100%)',
  },
  {
    id: 'tangerine-sun',
    displayNumber: '02',
    campaignName: 'Tangerine Sun',
    productId: solaris.id,
    productFamily: 'SOLARIS',
    productName: solaris.name,
    specs: `${solaris.shape} ${solaris.material.toLowerCase()} · ${solaris.weightGrams} g`,
    route: `/product/${solaris.slug}`,
    desktopImage: {
      avif: '/eyewear/hero-solaris-amber-800.avif',
      webp: '/eyewear/hero-solaris-amber-800.webp',
      width: 800,
      height: 340,
    },
    mobileImage: {
      avif: '/eyewear/hero-solaris-amber-640.avif',
      webp: '/eyewear/hero-solaris-amber-640.webp',
      width: 640,
      height: 272,
    },
    altText:
      'SPEXSY Solaris 04 Amber sunglasses in warm tortoise bio-acetate with tinted sun lenses shown at a three-quarter studio angle',
    background: '#FFE0CA',
    ambientRadial:
      'radial-gradient(ellipse 58% 58% at 64% 46%, rgba(255, 255, 255, 0.48) 0%, rgba(255, 121, 74, 0.12) 56%, transparent 78%)',
    primaryColor: '#FF794A',
    accentColor: '#B8360A',
    textColor: '#151515',
    shadowRgba: 'rgba(184, 54, 10, 0.22)',
    swatchGradient:
      'radial-gradient(circle at 32% 28%, #FFB496 0%, #FF794A 54%, #D84A18 100%)',
  },
  {
    id: 'electric-lime',
    displayNumber: '03',
    campaignName: 'Electric Lime',
    productId: pulse.id,
    productFamily: 'PULSE',
    productName: pulse.name,
    specs: `${pulse.shape} ${pulse.material} · ${pulse.weightGrams} g`,
    route: `/product/${pulse.slug}`,
    desktopImage: {
      avif: '/eyewear/hero-pulse-lime-843.avif',
      webp: '/eyewear/hero-pulse-lime-843.webp',
      width: 843,
      height: 358,
    },
    mobileImage: {
      avif: '/eyewear/hero-pulse-lime-640.avif',
      webp: '/eyewear/hero-pulse-lime-640.webp',
      width: 640,
      height: 272,
    },
    altText:
      'SPEXSY Pulse Flex Cobalt frame in faceted crystal acetate with vivid Electric Lime inner rim shown at a three-quarter angle',
    background: '#EFF7C8',
    ambientRadial:
      'radial-gradient(ellipse 58% 58% at 64% 46%, rgba(255, 255, 255, 0.5) 0%, rgba(215, 245, 66, 0.16) 56%, transparent 78%)',
    primaryColor: '#D7F542',
    accentColor: '#485D00',
    textColor: '#151515',
    shadowRgba: 'rgba(65, 84, 0, 0.20)',
    swatchGradient:
      'radial-gradient(circle at 32% 28%, #EEFF8C 0%, #D7F542 56%, #8AA800 100%)',
  },
  {
    id: 'soft-lavender',
    displayNumber: '04',
    campaignName: 'Soft Lavender',
    productId: aura.id,
    productFamily: 'AURA',
    productName: aura.name,
    specs: `${aura.shape} ${aura.material.toLowerCase()} · ${aura.weightGrams} g`,
    route: `/product/${aura.slug}`,
    desktopImage: {
      avif: '/eyewear/hero-aura-mint-762.avif',
      webp: '/eyewear/hero-aura-mint-762.webp',
      width: 762,
      height: 322,
    },
    mobileImage: {
      avif: '/eyewear/hero-aura-mint-640.avif',
      webp: '/eyewear/hero-aura-mint-640.webp',
      width: 640,
      height: 270,
    },
    altText:
      'SPEXSY Aura Mint Crystal frame in translucent mint acetate and brushed beta-titanium temples shown at a three-quarter studio angle',
    background: '#EAE2FA',
    ambientRadial:
      'radial-gradient(ellipse 58% 58% at 64% 46%, rgba(255, 255, 255, 0.52) 0%, rgba(180, 155, 239, 0.15) 56%, transparent 78%)',
    primaryColor: '#B49BEF',
    accentColor: '#5B38A6',
    textColor: '#151515',
    shadowRgba: 'rgba(91, 56, 166, 0.22)',
    swatchGradient:
      'radial-gradient(circle at 32% 28%, #E1D4FF 0%, #B49BEF 56%, #7350B9 100%)',
  },
];
