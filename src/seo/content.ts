import { ASSETS } from '../data/catalogData';

export type Topic = {
  title: string;
  summary: string;
  image: keyof typeof ASSETS;
  link: string;
  action: string;
  sections: [string, string][];
  article?: boolean;
  source?: string;
};
export const topics: Record<string, Topic> = {
  '/eyeglasses': {
    title: 'Eyeglasses & prescription spectacles in Bengaluru',
    summary:
      'Compare prescription eyeglasses by frame size, material and bridge fit. Ask SPEXSY in Kengeri or Mallathalli about a spectacle frame trial.',
    image: 'cobaltGeo',
    link: '/shop?category=Eyeglasses',
    action: 'Compare eyeglasses',
    sections: [
      [
        'Start with your daily routine',
        'For a pair you wear through lectures, meetings and commutes, try a familiar size first. Compare a wider acetate rim with a slender metal frame. Check how the temples sit under headphones.',
      ],
      [
        'Can I try frames before buying?',
        'Choose a shape in the lookbook and save its name. Ask the store to confirm a trial and lens compatibility before visiting. Sample designs do not indicate stock.',
      ],
      [
        'How much will a pair cost?',
        'Ask for an itemised quote for the frame, prescription lenses and optional coatings. Compare the same lens specification across quotes.',
      ],
    ],
  },
  '/sunglasses': {
    title: 'Sunglasses & cooling glasses in Bengaluru',
    summary:
      'Explore sunglasses for everyday travel in Bengaluru. Compare tints and frame coverage, then ask SPEXSY Kengeri or Mallathalli about a trial.',
    image: 'amberSun',
    link: '/shop?category=Sunglasses',
    action: 'Explore sunglasses',
    sections: [
      [
        'Are cooling glasses the same as sunglasses?',
        'Cooling glasses is a common name for sunglasses. When you visit, tell us whether you need a pair for commuting, outdoor walks or wearing over your spectacles. Ask the store to confirm the size and lens options before you travel.',
      ],
      [
        'Try the shape in motion',
        'For a walking commute, look down at your bag and turn to either side. A larger lens may offer more coverage but check that the rim clears your cheeks when you smile.',
      ],
      [
        'Which tint should I choose?',
        'Try amber and neutral tints in daylight with permission. Check a phone screen through polarised options. Ask to see documented UV specifications for the exact lens.',
      ],
      [
        'Can I use prescription lenses?',
        'Take your prescription and shortlist to an optician. Ask whether the curve suits the lens design and request an all-in quote before ordering.',
      ],
    ],
  },
  '/computer-glasses': {
    title: 'Computer glasses for work and study',
    summary:
      'Plan a desk-friendly frame fitting in Bengaluru using your monitor distance, reading habits and headset fit.',
    image: 'lensIndoor',
    link: '/shop?category=Computer',
    action: 'See computer frames',
    sections: [
      [
        'Measure your workspace',
        'Sit as you normally work. Note the distance from your eyes to your monitor, laptop and paperwork. Bring the measurements to a lens consultation.',
      ],
      [
        'Do I need a special frame?',
        'Compare slim temples under your headset and test whether the bridge stays put as you look down at a keyboard. Ask an optician to assess your prescription at your working distances.',
      ],
      [
        'What about coatings?',
        'Compare reflections with and without a sample coating under a desk lamp. Ask for separate prices and care instructions before choosing.',
      ],
    ],
  },
  '/kids-eyewear': {
    title: 'Children’s spectacles and kids’ eyewear',
    summary:
      'Explore smaller frames and flexible styles for children. Prepare for a fitting with practical checks for school and play.',
    image: 'kidsComputer',
    link: '/shop?category=Kids',
    action: 'Browse kids’ styles',
    sections: [
      [
        'Choose together',
        'Let your child choose two colours in a size recommended by the fitter. Try the frames with their school bag and usual hairstyle.',
      ],
      [
        'How do we check fit?',
        'Watch the bridge as your child looks down at a book. Ask the fitter to check the width, position of the lenses and temple length with the current prescription.',
      ],
      [
        'Can we arrange adjustments?',
        'Ask about spare parts, adjustment terms and the total lens and frame cost before committing to a pair. Confirm sizes with the store before travel.',
      ],
    ],
  },
  '/about': {
    title: 'About SPEXSY — Beyond Vision',
    summary:
      'SPEXSY is a Bengaluru eyewear brand with optical stores in Kengeri Satellite Town and Mallathalli. Our official website is www.spexsy.in.',
    image: 'lookbookFashion',
    link: '/frame-finder',
    action: 'Find a frame shape',
    sections: [
      [
        'From silhouette to fit',
        'Start with the lookbook. Compare shapes you like, then check the bridge and temple measurements against a pair you already wear. Our frame finder gives you a shortlist to try.',
      ],
      [
        'From screen to studio',
        'A digital preview cannot tell you how a frame feels after an hour. We designed the shortlist for an in-person fitting. The online catalogue shows samples and the appointment flow is currently a preview.',
      ],
    ],
  },
  '/contact': {
    title: 'Contact SPEXSY in Bengaluru',
    summary:
      'Find SPEXSY contact options, check when to call and prepare a frame, appointment or contact lens enquiry.',
    image: 'macroAcetate',
    link: '/stores',
    action: 'Check store contacts',
    sections: [
      [
        'How can I reach the nearest branch?',
        'Use Find a Store on www.spexsy.in to call or WhatsApp SPEXSY Kengeri next to Giriyas or SPEXSY Mallathalli near Krishna Hardware.',
      ],
      [
        'What should I include in an enquiry?',
        'Share the style name, colour and the type of visit you want. Ask for confirmation of stock or a time slot. Keep prescription files and personal health information out of general messages.',
      ],
      [
        'Does the booking form send a request?',
        'The preview saves a sample request in this browser session only. Wait for direct confirmation from the team before making a trip.',
      ],
    ],
  },
};

export const guides: Record<string, Topic> = {};
function guide(
  slug: string,
  title: string,
  summary: string,
  image: Topic['image'],
  link: string,
  action: string,
  sections: Topic['sections'],
  source?: string,
) {
  guides['/learn/' + slug] = { article: true, title, summary, image, link, action, sections, source };
}
guide(
  'face-shape',
  'How to choose spectacles for your face shape',
  'Use two contrasting frames to find the outline you like, then check the bridge and width.',
  'coralCat',
  '/frame-finder',
  'Try Frame Finder',
  [
    [
      'Change one thing at a time',
      'Pick two frames of similar width and colour. Try a round rim beside an angular one. Look at where the top edge sits against your brows and where the lower edge meets your cheeks. A face-shape label is a starting point, so feel free to choose either effect.',
    ],
    [
      'Test your favourite',
      'Take front and side photos from the same distance. Smile, look down and turn your head. If the pair shifts, try a different bridge in a similar silhouette before ruling out the shape.',
    ],
  ],
);
guide(
  'choose-an-optical-store',
  'Choosing an optical store in Bengaluru',
  'Compare a written quote, fitting support and follow-up arrangements before ordering glasses in Kengeri or Mallathalli.',
  'macroAcetate',
  '/stores',
  'Find a store',
  [
    [
      'Make a comparable shortlist',
      'Call two stores and ask who handles measurements, whether a fitting needs an appointment and which adjustments are included. Confirm the entrance and opening hours for your intended day—for example, SPEXSY Kengeri opens daily from 11:00 AM to 9:30 PM IST, while SPEXSY Mallathalli opens from 10:30 AM to 9:00 PM IST.',
    ],
    [
      'Compare the complete pair',
      'Request separate lines for the frame, both lenses, coatings and fitting. Ask what happens if the fit needs changing after collection. A cheaper frame may leave less room in your budget once the lenses are added.',
    ],
    [
      'Check ongoing adjustments and repairs',
      'Glasses need periodic nose-pad tuning, temple balancing and screw checks after months of commuting. Confirm whether your chosen neighbourhood branch handles in-person adjustments and repair assessments without shipping frames away unnecessarily.',
    ],
  ],
);
guide(
  'college-glasses',
  'How to choose glasses for college',
  'Test a pair through a lecture, a library session and the journey home with this fitting checklist.',
  'mintCrystal',
  '/eyeglasses',
  'Explore eyeglasses',
  [
    [
      'Recreate a study session',
      'Take your headphones and a book to the fitting. Look between a wall sign and the page, then put on your headphones. Check for pressure where the arms meet the ear cups.',
    ],
    [
      'Budget for daily use',
      'Ask for a basic pair quote first. Add optional finishes separately. Check whether the case fits your bag, whether the hinges can be serviced and how long a replacement would take during exams.',
    ],
  ],
);
guide(
  'desk-fitting',
  'A desk fitting checklist for computer glasses',
  'Map your working distances before asking about glasses for long days at a computer.',
  'lensIndoor',
  '/computer-glasses',
  'Compare computer frames',
  [
    [
      'Draw your desk',
      'Sketch a side view showing chair, screen and reading material. Measure each viewing distance from your normal seated position. Repeat at home if your second setup differs.',
    ],
    [
      'Bring the sketch to your appointment',
      'Tell the optician which screen you use most and whether you need to look across the room during meetings. Ask to try the proposed setup at those distances. Include your headset in the trial.',
    ],
  ],
);
guide(
  'spectacle-lens-types',
  'Understanding spectacle lens types',
  'Separate lens design, material and surface finishes when reading an optical quote.',
  'goldTitanium',
  '/lens-lab',
  'Explore Lens Lab',
  [
    [
      'Start with the tasks',
      'Ask the optician to explain which distances each design covers. Compare a single-vision option for one task with a multifocal design for several distances if both are suitable for your prescription.',
    ],
    [
      'Read the remaining lines',
      'Ask how the material changes the finished thickness in your chosen frame. Then check which finishes are included. Compare two quotes by keeping the prescription, frame size and design the same.',
    ],
  ],
);
guide(
  'contacts-or-glasses',
  'Contact lenses or eyeglasses?',
  'Compare the routines, recurring costs and fitting questions behind two everyday choices.',
  'lensOutdoor',
  '/contact-lenses',
  'Explore contact lenses',
  [
    [
      'Walk through your day',
      'Glasses can go straight into a case. Contact lenses require a fitting and a care routine. Think about handwashing facilities, replacement supplies and carrying backup glasses. The CDC advises removing contacts before showering or swimming.',
    ],
    [
      'Compare a full month',
      'Ask the practitioner which options are suitable—daily disposable packs skip nightly solution bottles, whereas bi-weekly or monthly lenses rely on fresh multipurpose disinfecting solution and clean cases. Calculate the recurring cost for both eyes before choosing.',
    ],
    [
      'Keep a backup pair of spectacles',
      'Even full-time contact lens wearers need a current pair of prescription eyeglasses for late nights, eye irritation, dusty rides, or screen rest days. Book a fitting or contact lens consultation at Kengeri or Mallathalli to review both options together.',
    ],
  ],
  'https://www.cdc.gov/contact-lenses/about/healthy-habits-keeping-water-away-from-contact-lenses.html',
);
guide(
  'cleaning-spectacles',
  'How to clean and maintain spectacles',
  'Keep a simple cleaning kit and check the parts of your glasses that collect dust.',
  'macroAcetate',
  '/learn',
  'Explore care guides',
  [
    [
      'Before wiping',
      'Check the care instructions for your coating. For water-safe glasses, rinse away loose Bengaluru road dust with cool water before wiping. Use a cleaner approved for coated lenses and a clean microfibre cloth, holding the bridge rather than the temple arm.',
    ],
    [
      'After cleaning',
      'Check the nose pads, the rim edge and the folds of your case. Wash or replace a cloth that leaves streaks without using fabric softener. Ask a fitter to look at persistent marks or stiff hinges before trying a stronger cleaning product.',
    ],
    [
      'Heat and storage habits',
      'Avoid leaving acetate or coated frames on a car dashboard, scooter under-seat storage in direct sun, or near hot steam. Store spectacles inside a rigid case with lenses facing upward when not in use.',
    ],
  ],
);
guide(
  'childrens-frame-fit',
  'Choosing children’s eyewear together',
  'Make a frame trial easier with a book, a favourite colour and a few movement checks.',
  'kidsComputer',
  '/kids-eyewear',
  'See children’s frames',
  [
    [
      'Give your child a choice',
      'Ask the fitter to select suitable sizes first. Let your child choose between two or three styles. Ask where the frame touches rather than asking only whether it feels comfortable.',
    ],
    [
      'Try a school-day task',
      'Have your child look down at a book, turn to you and smile. Point out any slipping or cheek contact to the fitter. Before leaving, practise folding the temples and putting the pair in its case.',
    ],
  ],
);
guide(
  'spectacle-prescription',
  'How to read a spectacle prescription',
  'Find the right and left eye entries and understand what to ask about the SPH, CYL and axis columns.',
  'goldTitanium',
  '/eye-care',
  'Explore eye care',
  [
    [
      'Read across one row',
      'Identify the eye and date first. SPH records spherical power. CYL and axis describe the cylindrical correction and its orientation. Preserve each plus or minus sign when discussing a value.',
    ],
    [
      'Check the intended use',
      'Ask the prescriber which entries apply to distance, reading or work. Leave blank boxes unchanged and ask about unclear handwriting. Bring the complete document to the fitting instead of calculating a new prescription yourself.',
    ],
  ],
  'https://www.college-optometrists.org/coo/media/media/documents/research/datasets/secondary-care-minimum-datasets-refraction-report.pdf',
);
guide(
  'travel-sunglasses',
  'Choosing sunglasses for everyday travel',
  'Test coverage, colour and how easily your sunglasses or cooling glasses work with the rest of your travel kit.',
  'amberSun',
  '/sunglasses',
  'Browse sunglasses',
  [
    [
      'Check the view and glare protection',
      'Try the pair outdoors with permission. Look ahead and to each side. Check whether bright overhead light comes in around the upper rim, and ask for the documented UV specification in writing—even for a dark cooling-glass tint.',
    ],
    [
      'Pack for the trip',
      'Read your phone and a transit display through polarised lenses to check screen visibility. Try your usual cap or riding helmet while stationary so temples do not pinch, and pick a rigid case that closes without pressing on the frame.',
    ],
    [
      'Prescription sunglasses vs everyday clip-ons',
      'If you wear prescription spectacles, ask an optician whether a curved sun frame suits your lens power or whether prescription-tinted flat fronts will give clearer edge vision and thinner rims.',
    ],
  ],
);
guide(
  'frame-size',
  'How to find your spectacle frame size',
  'Decode the three measurements inside a temple and use them to compare a new pair before visiting an optical store.',
  'cobaltGeo',
  '/shop',
  'Compare frame sizes',
  [
    [
      'Read the stamp',
      'In a marking such as 50 □ 18 140, the first number is lens width, the next is bridge width and the last is temple length, in millimetres. Photograph the stamp on a pair that fits comfortably before browsing new silhouettes.',
    ],
    [
      'Compare the whole shape',
      'Two frames with those numbers can have different overall widths because hinges and rim thickness vary. Put the pairs side by side. Compare the curve behind the ears and check where the bridge makes contact without pinching or sliding.',
    ],
    [
      'Match frame size to your prescription',
      'Higher minus or plus powers often look thinner and lighter in a well-centred medium lens width rather than an oversized rim. Bring your shortlist and prescription to SPEXSY Kengeri or Mallathalli to compare fit and lens balance in person.',
    ],
  ],
);
guide(
  'replace-or-repair',
  'When to repair or replace spectacle frames',
  'Decide what to take to a repair assessment and how to compare the resulting quotes.',
  'macroAcetate',
  '/book?service=eyewear-repair',
  'Preview a repair visit',
  [
    [
      'Collect the loose parts',
      'Keep any screw, pad or hinge part in a small bag inside the case. Note whether the fault appeared after a knock or gradually during everyday wear. Avoid bending the frame back before inspection.',
    ],
    [
      'Ask for two estimates',
      'Ask whether the hinge can be serviced and whether other parts show wear. Compare the repair warranty and turnaround with the cost of a replacement. Have an optician inspect the lenses before assuming they can be reused.',
    ],
  ],
);
guide(
  'eye-checkup-visit',
  'What happens during an eye checkup?',
  'Prepare your questions and distinguish a glasses measurement from a wider eye health examination.',
  'lensIndoor',
  '/book',
  'Preview a checkup',
  [
    [
      'Before you travel',
      'Ask who will perform the examination, which checks are included and whether any fee applies. Bring your current glasses, sunglasses, previous prescription and notes about reading or screen tasks you find tiring.',
    ],
    [
      'During the visit',
      'You may read a chart and compare different lenses. Ask what the results mean for your routine. A dilated eye exam involves additional checks as described by the National Eye Institute. Confirm the scope with your provider and ask where to arrange further medical care if needed.',
    ],
    [
      'After the measurement',
      'If you remove contact lenses regularly, ask how long to rest your eyes in glasses prior to a checkup. Request a clear copy of your measurement and discuss frame width and lens options before placing an order.',
    ],
  ],
  'https://www.nei.nih.gov/eye-health-information/healthy-vision/finding-eye-doctor/get-dilated-eye-exam',
);
guide(
  'lightweight-eyeglasses',
  'How to choose lightweight eyeglasses',
  'Compare the weight of a finished pair and how it rests on your nose and ears.',
  'goldTitanium',
  '/eyeglasses',
  'Explore frame materials',
  [
    [
      'Compare like with like',
      'Ask whether a quoted weight includes demonstration lenses. Have the optician estimate the finished weight with your prescription in two different frame sizes. A lighter empty frame may need larger lenses.',
    ],
    [
      'Notice where weight rests',
      'Wear each pair for several minutes. Look down at a phone and back up. If you keep pushing the frame up or feel pressure at one point, ask about bridge shape and balance before moving to a different material.',
    ],
  ],
);
topics['/frame-repair'] = {
  title: 'Spectacle frame repair in Bengaluru',
  summary:
    'Ask SPEXSY Kengeri or Mallathalli about loose screws, uneven temples and a frame adjustment before replacing your glasses.',
  image: 'macroAcetate',
  link: '/book?service=eyewear-repair',
  action: 'Preview a repair request',
  sections: [
    [
      'What can the team check?',
      'If one side sits higher or a hinge feels loose, ask for a fitting or repair assessment. The team can check alignment, hinge screws and nose pads.',
    ],
    [
      'How do I prepare?',
      'Keep loose parts in a small bag. Bring your glasses in a case and explain when the problem started. Avoid forcing a bent arm closed.',
    ],
    [
      'Can a damaged frame always be repaired?',
      'The answer depends on the material, damage and spare parts. Call the branch first and ask for an estimate after inspection.',
    ],
  ],
};
guide(
  'kengeri-eye-checkup',
  'Where to request an eye checkup in Kengeri',
  'Plan a visit to SPEXSY near Hoysala Circle in Kengeri Satellite Town, from confirming a time to finding the entrance.',
  'lensIndoor',
  '/stores/bengaluru-kengeri',
  'Kengeri contacts and directions',
  [
    [
      'Confirm the visit',
      'Call +91 85533 36722 or message on WhatsApp to check whether a checkup slot is available. The shop opens daily at 11:00 AM and closes at 9:30 PM IST. Ask when the last checkup starts and whether a fee applies.',
    ],
    [
      'Find the right entrance',
      'Look for 23/1 on 1st Main Road near Hoysala Circle, opposite Paragon Showroom and next to Giriyas in Kengeri Satellite Town (560060). If you are coming from RV College of Engineering or Kengeri Bus Terminal on the Purple Line, use the store pin to compare onward routes.',
    ],
    [
      'Pack for the fitting',
      'Take your current spectacles, any previous prescription and notes about the screen or reading distances you use at work. If you also want to compare eyeglasses or cooling glasses in Kengeri, ask about your shortlisted styles during the call.',
    ],
  ],
);

Object.assign(topics, guides);
