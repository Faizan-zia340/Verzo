import ContentHistory from '../components/ContentHistory.jsx';
import Seo from '../components/Seo.jsx';

// History is its own page now (it used to be a tab inside /dashboard).
// The ContentHistory component itself is unchanged.
export default function History() {
  return (
    <div className="min-h-screen bg-gray-50/80 dark:bg-ink-page">
      <Seo title="Penlix History — Your Content" description="Your generated content history on Penlix." path="/history" noindex />
      <div className="max-w-5xl mx-auto px-4 py-7">
        <ContentHistory />
      </div>
    </div>
  );
}
