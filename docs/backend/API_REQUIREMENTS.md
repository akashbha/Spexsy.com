# SPEXSY — Backend API Requirements Inventory

> **Phase 3.1 Implementation Status:**
> - **IMPLEMENTED AND VERIFIED (Memory Provider):** `GET /api/health`, `GET /api/v1/health/ready`, `GET /api/v1/stores`, `GET /api/v1/stores/:slug`, `GET /api/v1/stores/:slug/services`, `GET /api/v1/stores/:slug/availability` (synthetic IST fixture), `GET /api/v1/products`, `GET /api/v1/products/:slug`, `GET /api/v1/products/:slug/related`, `GET /api/v1/collections`, `GET /api/v1/appointment-services`.
> - **DEVELOPMENT ONLY (Memory Write):** `POST /api/v1/enquiries` (explicitly blocked in `APP_ENV=production`).
> - **DEFERRED TO PHASE 3.2+ (Auth & Supabase Persistence):** Authentication (`/api/auth/*`, `/api/staff/auth/*`), Bookings (`POST/PATCH /api/appointments`), Wishlist, Frame Requests, Contact Lenses, Prescriptions, Repairs, Loyalty/Vouchers/Coins/Referrals, Feedback, Notifications, Dashboard Analytics, Audit Logs.

This inventory maps every customer-facing and staff-facing operation in the SPEXSY frontend (`SpexsyContext.tsx`, `PlatformContext.tsx`, `spexsyPlatformAdapter.ts`, `AccountPage.tsx`, `DashboardPage.tsx`, and service pages) to the production backend APIs and PostgreSQL tables (`db/migrations/001`–`010`).

---

## 1. Authentication
| Operation | Frontend Component / Function | Current Source | Method & Endpoint | Request / Response | Auth & AuthZ | Validation & Errors | DB Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Customer OTP Send | `AccountPage.tsx` (`handleRegisterSubmit`) | Mock `'482910'` | `POST /api/auth/otp/send` | `{ mobileOrEmail, purpose }` -> `{ sent, retryAfterSec }` | Public (rate-limited) | Zod E.164 `+91` / email; `429` rate limit | `auth.users` |
| Customer OTP Verify / Register | `SpexsyContext.tsx` (`registerDemoCustomer`) | In-memory | `POST /api/auth/register` | `{ name, mobile, email, otp, preferredStoreId, birthMonth, consents }` -> `{ customer, session, welcomeVoucher }` | Public -> Customer | Zod + OTP check; `409` duplicate contact | `customers`, `customer_consents`, `welcome_vouchers`, `coin_wallets` |
| Customer Login | `SpexsyContext.tsx` (`signInDemoCustomer`) | In-memory | `POST /api/auth/login` | `{ mobileOrEmail, otp }` -> `{ customer, session }` | Public -> Customer | `401` invalid OTP, `403` suspended/deleted | `customers` |
| Account Recovery | `SpexsyContext.tsx` (`requestPasswordResetDemo`) | Toast only | `POST /api/auth/recover` | `{ contact }` -> `{ queued: true }` | Public (rate-limited) | Generic `200` to prevent enumeration | `auth.users` |
| Staff Login | `DashboardPage.tsx` (`signInDemoStaff`) | Client dropdown | `POST /api/staff/auth/login` | `{ email, password }` -> `{ staffSession, stores }` | Public -> Active Staff | `401` bad creds, `403` inactive staff | `staff_users`, `staff_roles`, `staff_store_assignments` |
| Sign Out | `signOutDemoCustomer`, `signOutDemoStaff` | In-memory | `POST /api/auth/logout` | `{}` -> `{ ok: true }` | Authenticated | Revoke session | `auth.sessions` |

## 2. Customers
| Operation | Frontend Component / Function | Current Source | Method & Endpoint | Request / Response | Auth & AuthZ | Validation & Errors | DB Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Get Own Profile | `AccountPage.tsx` | `SpexsyContext.customer` | `GET /api/customers/me` | `-> { customer, membershipSummary }` | Customer | `401` | `customers` |
| Update Profile & Prefs | `SpexsyContext.tsx` (`updateCustomerProfile`) | In-memory | `PATCH /api/customers/me` | `{ name, preferredStoreId, birthMonth, smsUpdates, emailUpdates }` -> `{ customer }` | Customer (own) | Zod; `400` invalid store | `customers`, `notification_preferences` |
| Request Account Deletion | *(Proposed DPDP)* | Missing | `POST /api/customers/me/deletion-request` | `{ reason }` -> `{ request }` | Customer (own) | `409` already pending | `account_deletion_requests` |

## 3. Staff
| Operation | Frontend Component / Function | Current Source | Method & Endpoint | Request / Response | Auth & AuthZ | Validation & Errors | DB Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| List Store Customers | `DashboardPage.tsx` | `SpexsyContext` | `GET /api/staff/customers?storeId=` | `-> { customers[] }` | Active Staff (store-scoped) | `403` cross-store | `customers` |
| Manage Staff Users | *(Proposed Admin)* | Missing | `GET/POST/PATCH /api/admin/staff` | `{ fullName, email, roleId, storeIds, isActive }` | Admin (`is_staff_admin`) | `403` non-admin | `staff_users`, `staff_store_assignments` |

## 4. Stores
| Operation | Frontend Component / Function | Current Source | Method & Endpoint | Request / Response | Auth & AuthZ | Validation & Errors | DB Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| List Active Stores | `StoresPage.tsx`, `StudioDetailPage.tsx` | `storesData.ts` | `GET /api/stores` | `-> { stores[], hours[], closures[] }` | Public | — | `store_configurations`, `store_operating_hours`, `store_holidays_and_closures` |
| Update Store Config | `SpexsyContext.tsx` (`updateStudioMeta`) | In-memory | `PATCH /api/staff/stores/:id` | `{ hoursText, phoneText, deliveryRadiusKm }` | Store Manager / Admin | `403` unassigned store | `store_configurations` |

## 5. Products
| Operation | Frontend Component / Function | Current Source | Method & Endpoint | Request / Response | Auth & AuthZ | Validation & Errors | DB Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| List / Filter Lookbook | `ShopPage.tsx` | `catalogData.ts` | `GET /api/products?category=&collection=&shape=&material=&q=` | `-> { products[], variants[], images[] }` | Public | — | `products`, `product_variants`, `product_images` |
| Get Product Detail | `ProductDetailPage.tsx` | `catalogData.ts` | `GET /api/products/:slug` | `-> { product, variants, images, storeAvailability }` | Public | `404` not found | `products`, `product_variants`, `store_product_availability` |
| Add Sample Product | `SpexsyContext.tsx` (`addSampleProduct`) | In-memory | `POST /api/admin/products` | `{ ...productPayload }` | Admin | Zod | `products`, `product_variants` |

## 6. Inventory (Store Availability)
| Operation | Frontend Component / Function | Current Source | Method & Endpoint | Request / Response | Auth & AuthZ | Validation & Errors | DB Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Update Store Availability | *(Proposed Staff)* | Missing | `PATCH /api/staff/availability` | `{ storeId, productId, variantId, status }` | Active Staff (assigned store) | `403` cross-store | `store_product_availability` |

## 7. Appointments
| Operation | Frontend Component / Function | Current Source | Method & Endpoint | Request / Response | Auth & AuthZ | Validation & Errors | DB Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Get Slot Availability | `BookAppointmentPage.tsx` (`getSlotState`) | `spexsyServices.ts` | `GET /api/appointments/slots?storeId=&date=` | `-> { slots: [{ timeSlot, remainingCapacity, blocked }] }` | Public | `400` invalid date | `store_slot_configs`, `store_blocked_slots`, `appointments` |
| Book Appointment | `SpexsyContext.tsx` (`submitAppointmentRequest`) | In-memory | `POST /api/appointments` | `{ serviceId, storeId, dateIso, timeSlot, name, mobile, trialFrameIds }` -> `{ appointment }` | Customer / Public | `book_appointment_atomic`; `409` slot full/holiday | `appointments`, `appointment_status_history` |
| Reschedule / Cancel | `SpexsyContext.tsx` (`rescheduleAppointment`, `updateAppointmentStatus`) | In-memory | `PATCH /api/appointments/:id` | `{ status, dateIso?, timeSlot? }` | Customer (own) / Staff (store) | `403`, `409` slot full | `appointments`, `appointment_status_history` |
| Toggle Blocked Slot | `SpexsyContext.tsx` (`toggleSlotDisabled`) | In-memory | `POST/DELETE /api/staff/slots/block` | `{ storeId, dateIso, timeSlot, reason }` | Active Staff (store) | `403` | `store_blocked_slots` |

## 8. Wishlist
| Operation | Frontend Component / Function | Current Source | Method & Endpoint | Request / Response | Auth & AuthZ | Validation & Errors | DB Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Sync / Toggle Wishlist | `SpexsyContext.tsx` (`toggleWishlist`) | `localStorage` | `GET/POST/DELETE /api/wishlist/:productId?` | `{ productId }` -> `{ wishlistIds[] }` | Customer (own) | `404` invalid product | `customer_wishlists` |

## 9. Frame Requests
| Operation | Frontend Component / Function | Current Source | Method & Endpoint | Request / Response | Auth & AuthZ | Validation & Errors | DB Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Submit Frame Request | `PlatformContext.tsx` (`submitFrameRequest`) | In-memory | `POST /api/requests/frames` | `{ frameName, category, preferredShape, storeId, refImagePath? }` | Customer / Public | `frameRequestAdapter` MIME/size | `frame_requests`, `frame_request_status_history` |
| Staff Update Frame Req | `PlatformContext.tsx` (`staffUpdateFrameRequest`) | In-memory | `PATCH /api/staff/requests/frames/:id` | `{ status, staffNote }` | Active Staff (store) | `403` cross-store | `frame_requests`, `frame_request_status_history` |

## 10. Contact Lenses
| Operation | Frontend Component / Function | Current Source | Method & Endpoint | Request / Response | Auth & AuthZ | Validation & Errors | DB Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Check Delivery Eligibility | `spexsyPlatformAdapter.ts` (`deliveryAdapter.checkEligibility`) | Client Haversine | `POST /api/contact-lenses/eligibility` | `{ lat, lng }` -> `{ eligible, distanceKm, radiusLimitKm, nearestStoreId }` | Public | Bounds check | `store_configurations` |
| Submit Contact Lens Req | `PlatformContext.tsx` (`submitContactLensRequest`) | In-memory | `POST /api/requests/contact-lenses` | `{ categoryId, optionLabel, qty, rxPath?, fulfilmentMode, address? }` | Customer / Public | `chk_delivery_requires_address` | `contact_lens_requests`, `delivery_addresses`, `contact_lens_status_history` |
| Staff Update Fulfilment | `PlatformContext.tsx` (`staffUpdateContactLensRequest`) | In-memory | `PATCH /api/staff/requests/contact-lenses/:id` | `{ status, staffNote, prescriptionVerified }` | Active Staff (store) | `403` | `contact_lens_requests`, `fulfilment_records` |

## 11. Prescriptions
| Operation | Frontend Component / Function | Current Source | Method & Endpoint | Request / Response | Auth & AuthZ | Validation & Errors | DB Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Get Signed Upload URL | `PrescriptionsPage.tsx` (`simulateSecureUpload`) | `setTimeout` | `POST /api/prescriptions/upload-url` | `{ fileName, fileMime, fileSizeBytes }` -> `{ signedUrl, storagePath }` | Customer | MIME + <= 10 MB | `prescriptions` |
| Create Prescription | `PlatformContext.tsx` (`addPrescriptionSubmission`) | In-memory | `POST /api/prescriptions` | `{ storeId, storagePath, fileName, fileMime, fileSizeBytes, notes }` | Customer (own) | `400` invalid path | `prescriptions` |
| Staff Review & Signed Read | `PlatformContext.tsx` (`staffReviewPrescription`) | In-memory | `GET /api/staff/prescriptions/:id/signed-url` & `PATCH /api/staff/prescriptions/:id` | `{ staffReviewNote }` -> `{ prescription, signedReadUrl }` | Optometrist / Manager (store) | Logs access in `prescription_access_logs` | `prescriptions`, `prescription_access_logs`, `eye_examination_records` |

## 12. Repairs
| Operation | Frontend Component / Function | Current Source | Method & Endpoint | Request / Response | Auth & AuthZ | Validation & Errors | DB Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Lookup Authorised Repair | `RepairsPage.tsx` (`lookupAuthorisedRepair`) | In-memory | `GET /api/repairs/:referenceCode?mobileLast4=` | `-> { repair, timeline[] }` | Customer (own) or Ref + Mobile | `403` unauthorized, `404` | `repairs`, `repair_stage_history` |
| Create / Update Repair | `PlatformContext.tsx` (`createTrackedRepair`, `staffUpdateTrackedRepair`) | In-memory | `POST/PATCH /api/staff/repairs/:id?` | `{ stage, staffNote, collectionInstructions }` | Workshop / Manager (store) | `403` | `repairs`, `repair_stage_history` |

## 13. Rewards (Config & Membership)
| Operation | Frontend Component / Function | Current Source | Method & Endpoint | Request / Response | Auth & AuthZ | Validation & Errors | DB Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Get / Update Reward Config | `PlatformContext.tsx` (`staffUpdateRewardConfig`) | In-memory | `GET /api/rewards/config` & `PATCH /api/admin/rewards/config` | `{ ...configFields }` | Public (GET) / Admin (PATCH) | `403` non-admin | `reward_configurations` |
| Verify Visit / Purchase | `PlatformContext.tsx` (`staffVerifyVisit`, `staffVerifyPurchase`) | In-memory | `POST /api/staff/purchases/verify` | `{ customerId, storeId, billRef, amountPaise, summary }` | Active Staff (store) | `403` | `verified_purchases` |

## 14. Vouchers
| Operation | Frontend Component / Function | Current Source | Method & Endpoint | Request / Response | Auth & AuthZ | Validation & Errors | DB Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Issue Welcome Voucher | `PlatformContext.tsx` (`issueOneTimeWelcomeVoucher`) | In-memory | `POST /api/vouchers/welcome` | `-> { welcomeVoucher }` | Customer (auto on register) | `409` already issued | `welcome_vouchers` |
| Staff Redeem Voucher | `PlatformContext.tsx` (`staffRedeemWelcomeVoucher`) | In-memory | `POST /api/staff/vouchers/:code/redeem` | `{ storeId, billRef, billAmountPaise }` | Active Staff (store) | `redeem_welcome_voucher_atomic`; `409` redeemed/expired | `welcome_vouchers`, `voucher_redemptions` |

## 15. Coins
| Operation | Frontend Component / Function | Current Source | Method & Endpoint | Request / Response | Auth & AuthZ | Validation & Errors | DB Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Get Coin Wallet & Ledger | `CoinWalletPage.tsx` | In-memory | `GET /api/coins/wallet` | `-> { wallet, transactions[], checkins[], redemptions[] }` | Customer (own) | `401` | `coin_wallets`, `coin_transactions`, `daily_checkins`, `coin_redemption_requests` |
| Claim Daily Check-In | `PlatformContext.tsx` (`claimDailyCoin`) | Client IST | `POST /api/coins/checkin` | `-> { checkinDateIst, coinsAwarded, newBalance, newStreak }` | Customer (own) | `claim_daily_checkin_atomic`; `409` already claimed today | `daily_checkins`, `coin_wallets`, `coin_transactions` |
| Request Coin Redemption | `PlatformContext.tsx` (`requestCoinRedemption`) | In-memory | `POST /api/coins/redemptions` | `{ coinsRequested, storeId }` -> `{ request }` | Customer (own) | `request_coin_redemption_atomic`; `400` insufficient | `coin_wallets`, `coin_redemption_requests` |
| Staff Approve / Reject / Adjust | `PlatformContext.tsx` (`staffApproveCoinRedemption`, `staffRejectCoinRedemption`, `staffAdjustCoins`) | In-memory | `POST /api/staff/coins/redemptions/:id/resolve` & `POST /api/staff/coins/adjust` | `{ approve, staffNote }` | Store Manager / Admin | `403` | `coin_wallets`, `coin_transactions`, `coin_redemption_requests` |

## 16. Referrals
| Operation | Frontend Component / Function | Current Source | Method & Endpoint | Request / Response | Auth & AuthZ | Validation & Errors | DB Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Create / List Referrals | `ReferralsPage.tsx` (`addReferralInvite`) | In-memory | `GET/POST /api/referrals` | `{ friendName, friendMobile }` -> `{ referral }` | Customer (verified purchase) | Anti-self-referral & duplicate check | `referrals` |
| Staff Verify Referral | `PlatformContext.tsx` (`staffUpdateReferralStatus`) | In-memory | `PATCH /api/staff/referrals/:id` | `{ status, storeId }` | Active Staff (store) | `403` | `referrals` |

## 17. Feedback & Enquiries
| Operation | Frontend Component / Function | Current Source | Method & Endpoint | Request / Response | Auth & AuthZ | Validation & Errors | DB Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Submit / Resolve Feedback | `FeedbackPage.tsx` (`recordFeedback`, `staffResolveCallback`) | In-memory | `POST /api/feedback` & `PATCH /api/staff/feedback/:id` | `{ storeId, rating, comment, callbackRequested }` | Customer / Staff (store) | Rating `1..5` | `visit_feedback` |
| Submit / Reply Enquiry | `AssistanceWidget.tsx` (`submitEnquiry`, `markEnquiryReplied`) | In-memory | `POST /api/enquiries` & `PATCH /api/staff/enquiries/:id` | `{ name, contact, topic, message }` | Public (POST) / Staff (PATCH) | Zod | `customer_enquiries` |

## 18. Notifications & Engagement
| Operation | Frontend Component / Function | Current Source | Method & Endpoint | Request / Response | Auth & AuthZ | Validation & Errors | DB Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Reminders / Care / Challenges | `RemindersPage`, `CareHubPage`, `ChallengesPage` | In-memory | `GET/POST/PATCH /api/engagement/*` | `{ ...payload }` | Customer (own) | Zod | `eye_care_reminders`, `care_tasks`, `care_activity_logs`, `challenge_*` |
| Dispatch Scheduled Reminders | `PlatformContext.tsx` (`staffMarkReminderSent`) | Manual demo | Cron / Queue Worker -> `POST /api/internal/notifications/dispatch` | `-> { sentCount }` | `service_role` / Cron secret | Logs provider status | `notification_delivery_logs` |

## 19. Dashboard Analytics
| Operation | Frontend Component / Function | Current Source | Method & Endpoint | Request / Response | Auth & AuthZ | Validation & Errors | DB Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Store & Loyalty KPIs | `StaffLoyaltyAndRequestsPanels.tsx` (`StaffAnalyticsModule`) | Client array counts | `GET /api/staff/analytics?storeId=` | `-> { kpis: { vouchersIssued, vouchersRedeemed, coinsOutstanding, ... } }` | Store Manager / Admin | `403` | Aggregated views across loyalty & request tables |

## 20. Audit Logs
| Operation | Frontend Component / Function | Current Source | Method & Endpoint | Request / Response | Auth & AuthZ | Validation & Errors | DB Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Read Operational Audit Log | `DashboardPage.tsx` (`auditLog`) | In-memory | `GET /api/staff/audit-logs?storeId=` | `-> { entries[] }` | Store Manager (own store) / Admin (all) | Immutable (read-only) | `audit_logs`, `staff_activity_logs` |
