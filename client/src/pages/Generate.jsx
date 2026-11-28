import Generator from '../components/Generator.jsx';
import Seo from '../components/Seo.jsx';

// Generate is its own page now (it used to be a tab inside /dashboard).
// The Generator component itself is unchanged.
export default function Generate() {
  return (
    <div className="min-h-screen bg-gray-50/80 dark:bg-ink-page">
      <Seo title="Penlix Generate — Create Content" description="Generate blogs, emails, social posts and ads with Penlix — 1 credit per generation." path="/generate" noindex />
      <div className="max-w-5xl mx-auto px-4 py-7">
        <Generator />
      </div>
    </div>
  );
}
