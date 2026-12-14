// Terms & Conditions text supplied by the founder on 2026-11-29 (published verbatim, structured for rendering).
// Any wording change must be confirmed by the founder first (CLAUDE.md change-control rule).

export const TERMS_EFFECTIVE_DATE = "14 December 2026";

export type TermsBlock = { p: string } | { ul: string[] };
export type TermsSection = { title: string; blocks: TermsBlock[] };

export const TERMS_INTRO: string[] = [
  "Welcome to PyaarePets!",
  "These Terms & Conditions govern your access to and use of the PyaarePets website, mobile applications, services and related platform features (collectively, the “Platform”).",
  "PyaarePets is a pet-care platform designed to connect pet parents with pet-care service providers, helping users discover, connect with, and access pet-related services.",
  "By accessing or using PyaarePets, you agree to these Terms & Conditions. If you do not agree, please discontinue using the Platform.",
];

export const TERMS_SECTIONS: TermsSection[] = [
  {
    title: "About PyaarePets",
    blocks: [
      { p: "PyaarePets provides a digital platform that helps:" },
      {
        ul: [
          "Pet Parents discover pet-care services and providers.",
          "Pet Parents connect with veterinarians, groomers, pet boarding facilities, trainers and other pet-care professionals.",
          "Pet Service Providers showcase their services and manage their business activities.",
          "Users access relevant pet-care information and platform features.",
        ],
      },
      { p: "PyaarePets may introduce additional services and features as the platform evolves." },
    ],
  },
  {
    title: "Eligibility and User Accounts",
    blocks: [
      { p: "To use PyaarePets, you must:" },
      {
        ul: [
          "Be at least 18 years old or use the Platform under the supervision of a parent or legal guardian.",
          "Provide accurate and complete registration information.",
          "Maintain the confidentiality of your account credentials.",
          "Keep your contact details updated.",
          "Notify us if you suspect unauthorised access to your account.",
        ],
      },
      { p: "You are responsible for activities performed through your account." },
      {
        p: "PyaarePets reserves the right to suspend or restrict accounts that contain misleading information, violate these Terms or create risks for other users.",
      },
    ],
  },
  {
    title: "Pet Parent Responsibilities",
    blocks: [
      { p: "As a Pet Parent, you agree to:" },
      {
        ul: [
          "Provide accurate information about your pet.",
          "Share relevant medical, vaccination, behavioural and health information with service providers when necessary.",
          "Communicate your pet’s specific requirements before confirming a service.",
          "Ensure that your pet is suitable for the selected service.",
          "Follow the service provider’s reasonable safety instructions.",
          "Treat service providers and other users respectfully.",
        ],
      },
      { p: "Pet Parents are responsible for making informed decisions when selecting and booking services." },
    ],
  },
  {
    title: "Pet Profiles and Health Information",
    blocks: [
      { p: "PyaarePets may allow users to create and maintain digital pet profiles." },
      { p: "These profiles may include:" },
      {
        ul: [
          "Pet name, breed, age and photographs.",
          "Vaccination and medical records.",
          "Allergies and health conditions.",
          "Medical history and prescriptions.",
          "Other relevant pet-care information.",
        ],
      },
      { p: "Users are responsible for ensuring that the information they upload is accurate and updated." },
      {
        p: "PyaarePets is not a veterinary healthcare provider and does not independently verify the accuracy of medical information uploaded by users.",
      },
    ],
  },
  {
    title: "Pet Service Providers",
    blocks: [
      { p: "Service providers using PyaarePets must:" },
      {
        ul: [
          "Provide accurate business and contact information.",
          "List services, prices and availability honestly.",
          "Maintain appropriate qualifications, registrations and licences wherever legally required.",
          "Follow applicable animal welfare, hygiene and safety standards.",
          "Treat pets humanely and responsibly.",
          "Communicate service terms clearly to customers.",
          "Honour confirmed bookings or promptly communicate any changes.",
          "Maintain professional conduct.",
        ],
      },
      {
        p: "PyaarePets may request verification documents and may suspend or remove provider listings if information is misleading or if serious complaints arise.",
      },
    ],
  },
  {
    title: "Service Bookings",
    blocks: [
      { p: "PyaarePets may allow Pet Parents to discover and request or book services through the Platform." },
      { p: "Please note:" },
      {
        ul: [
          "Service availability is subject to provider confirmation.",
          "Service details, pricing and conditions should be reviewed before booking.",
          "A booking is considered confirmed only when the applicable confirmation process is completed.",
          "Any special requirements should be communicated before the service begins.",
          "Changes to bookings are subject to the relevant provider’s policies.",
        ],
      },
      { p: "PyaarePets does not guarantee that every listed service will be available at all times." },
    ],
  },
  {
    title: "Payments and Pricing",
    blocks: [
      { p: "Service prices are determined by the respective service providers unless otherwise stated." },
      { p: "Where online payments are enabled:" },
      {
        ul: [
          "Applicable charges will be displayed during the booking or payment process.",
          "Users must provide accurate payment information.",
          "Payments may be processed through third-party payment service providers.",
          "Additional taxes or applicable charges may apply.",
          "Payment confirmation is subject to successful processing.",
        ],
      },
      { p: "PyaarePets will communicate any platform fees or additional charges before they are applied." },
      {
        p: "Payment collection, commissions, refunds and settlement policies will be governed by the applicable service-specific or provider agreements.",
      },
    ],
  },
  {
    title: "Cancellation, Rescheduling and Refunds",
    blocks: [
      { p: "Cancellation and refund eligibility may depend on:" },
      {
        ul: [
          "The type of service booked.",
          "The cancellation time.",
          "The provider’s cancellation policy.",
          "Whether the service has already started or been completed.",
          "Applicable platform and payment processing conditions.",
        ],
      },
      {
        p: "Before confirming a booking, users should review the cancellation and refund policy displayed for that service.",
      },
      {
        p: "Where PyaarePets processes a refund, the refund timeline may depend on the payment provider and banking system.",
      },
      {
        p: "Specific cancellation windows, refund rules and processing timelines will be published separately before paid bookings are activated.",
      },
    ],
  },
  {
    title: "Veterinary and Medical Disclaimer",
    blocks: [
      { p: "PyaarePets is not a substitute for professional veterinary advice, diagnosis or treatment." },
      {
        p: "Any educational content, information, recommendations or health-related records available on the Platform are provided for general informational and record-management purposes.",
      },
      { p: "Users should:" },
      {
        ul: [
          "Consult a qualified veterinarian for medical concerns.",
          "Not delay professional treatment based on information found on the Platform.",
          "Seek immediate veterinary attention in emergencies.",
          "Avoid treating general content as a medical diagnosis or prescription.",
        ],
      },
      { p: "Veterinary services are provided by the respective professionals, not by PyaarePets." },
    ],
  },
  {
    title: "Pet Safety and Animal Welfare",
    blocks: [
      { p: "The safety and welfare of pets are important to PyaarePets." },
      { p: "Users and service providers are expected to follow responsible animal-care practices." },
      {
        p: "Pet Parents should disclose known behavioural issues, medical conditions and special handling requirements.",
      },
      {
        p: "Service providers should maintain appropriate safety arrangements and communicate any incidents to the pet parent promptly.",
      },
      {
        p: "PyaarePets may investigate reported incidents and take appropriate action against accounts or listings that violate platform policies.",
      },
    ],
  },
  {
    title: "Third-Party Service Providers",
    blocks: [
      { p: "PyaarePets may display or facilitate access to services offered by independent third-party providers." },
      { p: "These providers operate independently and are responsible for their own:" },
      {
        ul: [
          "Service quality and delivery.",
          "Pricing and availability.",
          "Professional qualifications.",
          "Business licences and compliance.",
          "Customer interactions.",
          "Pet handling and care practices.",
        ],
      },
      {
        p: "Unless expressly stated otherwise, PyaarePets does not directly provide veterinary, grooming, boarding, training or other professional pet-care services.",
      },
      {
        p: "A listing on PyaarePets should not automatically be interpreted as a guarantee or endorsement of a provider’s professional performance.",
      },
    ],
  },
  {
    title: "Reviews, Ratings and User Content",
    blocks: [
      { p: "Users may be permitted to submit reviews, ratings, photographs and other content." },
      { p: "By submitting content, you confirm that:" },
      {
        ul: [
          "You own the content or have permission to share it.",
          "The content is accurate and not misleading.",
          "It does not violate another person’s rights.",
          "It does not contain abusive, unlawful or harmful material.",
        ],
      },
      {
        p: "You grant PyaarePets a non-exclusive licence to display and use submitted content for operating, improving and promoting the Platform, subject to applicable privacy and consent requirements.",
      },
      { p: "PyaarePets reserves the right to remove content that violates its policies." },
    ],
  },
  {
    title: "Prohibited Activities",
    blocks: [
      { p: "Users must not:" },
      {
        ul: [
          "Provide false or misleading information.",
          "Impersonate another person or business.",
          "Misuse another user’s personal information.",
          "Upload harmful, offensive or unlawful content.",
          "Attempt unauthorised access to the Platform.",
          "Interfere with Platform operations or security.",
          "Use the Platform for fraudulent or illegal activities.",
          "Engage in animal abuse, neglect or exploitation.",
          "Circumvent platform safeguards or misuse booking features.",
        ],
      },
      { p: "Violations may result in account suspension, removal or other appropriate action." },
    ],
  },
  {
    title: "Privacy and Personal Information",
    blocks: [
      { p: "Your use of PyaarePets is also governed by our Privacy Policy." },
      { p: "We may collect and process information necessary to operate the Platform, including:" },
      {
        ul: [
          "Account and contact information.",
          "Pet profile information.",
          "Booking and transaction details.",
          "Provider business information.",
          "User feedback and support communications.",
        ],
      },
      { p: "We handle personal information in accordance with our Privacy Policy and applicable laws in India." },
      { p: "If a chat is reported, our team may read it to review the report." },
      {
        p: "Please review the Privacy Policy to understand how your information is collected, used, stored and shared.",
      },
    ],
  },
  {
    title: "Intellectual Property",
    blocks: [
      {
        p: "All Platform branding, logos, designs, software, original content, graphics and related intellectual property belonging to PyaarePets are protected by applicable intellectual property laws.",
      },
      {
        p: "Users may not copy, reproduce, distribute, modify or commercially exploit PyaarePets intellectual property without prior written permission.",
      },
      { p: "User-submitted content remains subject to the ownership and licence terms described in these Terms." },
    ],
  },
  {
    title: "Limitation of Liability",
    blocks: [
      { p: "To the extent permitted by applicable law, PyaarePets shall not be responsible for:" },
      {
        ul: [
          "Independent acts or omissions of third-party service providers.",
          "The quality or outcome of services delivered by independent providers.",
          "Inaccurate information supplied by users or providers.",
          "Disputes between Pet Parents and service providers.",
          "Interruptions caused by third-party systems or circumstances beyond reasonable control.",
        ],
      },
      { p: "Nothing in these Terms excludes liability that cannot legally be excluded under applicable law." },
    ],
  },
  {
    title: "Suspension and Termination",
    blocks: [
      { p: "PyaarePets may suspend, restrict or terminate access to the Platform where:" },
      {
        ul: [
          "These Terms are violated.",
          "Fraudulent or unlawful activity is identified.",
          "User or pet safety is at risk.",
          "Misleading business or service information is provided.",
          "Required legal or regulatory action is necessary.",
        ],
      },
      {
        p: "Users may request account closure through the contact details provided below, subject to applicable legal and record-retention requirements.",
      },
    ],
  },
  {
    title: "Changes to These Terms",
    blocks: [
      {
        p: "PyaarePets may update these Terms from time to time to reflect changes in services, platform functionality, business operations or applicable laws.",
      },
      { p: "Updated Terms will be published on the Platform with a revised effective date." },
      {
        p: "Continued use of the Platform after applicable changes take effect constitutes acceptance of the updated Terms, to the extent permitted by law.",
      },
    ],
  },
  {
    title: "Governing Law and Jurisdiction",
    blocks: [
      { p: "These Terms shall be governed by the laws of India." },
      {
        p: "Subject to applicable law, courts having jurisdiction in Surat, Gujarat, India shall have jurisdiction over disputes arising from these Terms.",
      },
    ],
  },
];

export const TERMS_CONTACT = {
  name: "PyaarePets",
  website: "pyaarepets.com",
  email: "pyaarepetsweb@gmail.com",
  phone: "+91 9327382503",
  address: "Surat, Gujarat",
};
