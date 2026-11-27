// Site-wide settings. Change these in one place.
export const site = {
  // Shown in the header, the footer and the browser tab.
  name: 'Art by Dudas',

  // Used by search engines and link previews.
  description:
    'Art by Dudas: AI-generated paintings, released in numbered collections.',

  // Optional. When set, an "Inquire about this work" link appears beside every painting
  // and a contact link appears in the footer.
  contactEmail: '',

  // Optional links shown in the footer, e.g. { label: 'Instagram', href: 'https://…' }
  links: [] as { label: string; href: string }[],
};
