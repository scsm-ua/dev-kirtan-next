/**/
export const CREATOR = 'Sri Chaitanya Saraswat Math Worldwide';
export const KEYWORDS = ['Kirtan', 'Kirtan Guide', 'Sri Chaitanya Saraswat Math', 'Gaudiya gitanjali', 'Vaishnava songbook', 'devotional songs', 'bhajans'];
// Search engines cut a result title around this length.
export const MAX_TITLE_LENGTH = 60;

// Search engines cut a result description (snippet) around this length.
export const MAX_DESCRIPTION_LENGTH = 155;

export const PUBLISHER = 'Sri Chaitanya Saraswat Math Worldwide';

export const ROBOTS = {
  index: process.env.NEXT_PUBLIC_ENV === 'production',
  follow: process.env.NEXT_PUBLIC_ENV === 'production',
  nocache: false,
  googleBot: {
    index: process.env.NEXT_PUBLIC_ENV === 'production',
    follow: process.env.NEXT_PUBLIC_ENV === 'production',
    noimageindex: false,
    'max-image-preview': 'large',
    'max-snippet': -1
  }
};
