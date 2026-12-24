import { COLLECTIONS } from '../data/catalogData';
import { stores } from '../data/storesData';

export type Destination = [string, string];
export const groups: Record<string, Destination[]> = {
  'Shop eyewear': [
    ['Eyeglasses', '/shop?category=Eyeglasses'],
    ['Sunglasses', '/shop?category=Sunglasses'],
    ['Computer Glasses', '/shop?category=Computer'],
    ['Kids’ Eyewear', '/shop?category=Kids'],
    ['Contact Lenses', '/contact-lenses'],
    ['Explore All Frames', '/shop'],
  ],
  Discover: [
    ['Find Your Frame', '/frame-finder'],
    ['Find Your Shape', '/#find-your-shape'],
    ['Vision Profile Quiz', '/quiz'],
    ['Lens Lab', '/lens-lab'],
    ['Lens Finder', '/lens-finder'],
    ['Eyewear Guides', '/learn'],
    ['Eye Care', '/eye-care'],
    ['Care Companion', '/care?tab=companion'],
  ],
  Services: [
    ['Book Eye Checkup', '/book?service=eye-checkup'],
    ['Find a Store', '/stores'],
    ['Frame Repair', '/book?service=eyewear-repair'],
    ['Track Repair', '/repairs'],
    ['Submit Prescription', '/prescriptions'],
    ['Contact Us', '/contact'],
    ['Frame Trial', '/book?service=frame-trial'],
    ['Lens Consultation', '/book?service=lens-consultation'],
  ],
  'My SPEXSY': [
    ['My Account', '/account'],
    ['Saved Frames', '/wishlist'],
    ['Rewards & Coins', '/rewards/wallet'],
    ['Referrals', '/referrals'],
    ['My Requests', '/account?tab=requests'],
    ['Appointments', '/account?tab=appointments'],
    ['Reminders', '/reminders'],
    ['Challenges', '/challenges'],
    ['Compare Frames', '/wishlist#compare'],
  ],
  'Contact Lenses': [
    ['Explore Contact Lenses', '/contact-lenses'],
    ['Request Lenses', '/contact-lenses#request-lenses'],
    ['Delivery Check', '/contact-lenses#delivery-check'],
    ['Store Pickup', '/contact-lenses?mode=pickup#request-lenses'],
  ],
  Collections: COLLECTIONS.map((c) => [c.title, '/shop?collection=' + c.slug]),
  Studios: stores.map((s) => [s.locality + ' Store', '/stores/' + s.slug]),
};
export const mega: Record<string, string[]> = {
  Discover: ['Discover', 'Studios'],
  Eyewear: ['Shop eyewear', 'Collections'],
  'Contact Lenses': ['Contact Lenses', 'Studios'],
  Services: ['Services', 'Studios'],
  Rewards: ['My SPEXSY', 'Studios'],
};
const shop = groups['Shop eyewear'],
  account = groups['My SPEXSY'],
  services = groups.Services;
export const shortcuts: Record<string, Destination[]> = {
  Explore: [shop[0], shop[1], shop[4], groups.Discover[0]],
  Saved: [account[1], account[8], services[6]],
  Account: [['My Profile', '/account?tab=profile'], account[2], account[4], account[5]],
  Book: [services[0], services[6], services[7]],
};
