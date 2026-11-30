import { useApplicationIntake } from '../utils/use-application-intake';
import { FiMic, FiArrowRight } from 'react-icons/fi';
import { SEO } from '../components/SEO';

const PublishTalk = () => {
  const {status,reference,error,submit,focusStatus}=useApplicationIntake('talk');
  return (
    <>
      <SEO
        path="/publishtalk"
        title="Publish Your Talk | TEDxAmman"
        description="Submit your talk to be featured by TEDxAmman."
      />
      <div className="pt-24 pb-20 bg-gradient-to-br from-gray-50 to-white min-h-screen">
        <div className="container-padding max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h1 className="text-4xl md:text-5xl font-bold mb-6">
              <span className="text-gray-800">Publish Your</span>{' '}
              <span className="text-ted-red">Talk</span>
            </h1>
            <p className="text-lg text-gray-600">
              Tell our curation team about your talk and the idea you’d like to share with Amman.
            </p>
          </div>

          <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-100">
            {status === 'success' ? <div ref={focusStatus} tabIndex={-1} role="status" className="rounded-xl bg-green-50 p-6 text-green-900">Your talk submission was received. Reference <strong className="break-all">{reference}</strong>.</div> : <>
            {status === 'error' && <p ref={focusStatus} tabIndex={-1} role="alert" className="mb-4 text-red-700">We could not submit your talk. {error} Your entries are still here.</p>}
            <form
              onSubmit={submit}
              name="publish-your-talk"
              method="POST"
              className="space-y-6 text-gray-900"
            >
              <div hidden>
                <input name="bot-field" />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Full Name</label>
                <input type="text" aria-label="Full Name" name="full_name" maxLength={180} className="w-full px-4 py-2 rounded-lg border" required />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium mb-2">Email Address</label>
                  <input type="email" aria-label="Email Address" name="email" maxLength={254} className="w-full px-4 py-2 rounded-lg border" required />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Mobile Number</label>
                  <input type="tel" aria-label="Mobile Number" name="mobile" maxLength={40} className="w-full px-4 py-2 rounded-lg border" required />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Talk Title</label>
                <input type="text" aria-label="Talk Title" name="talk_title" maxLength={300} className="w-full px-4 py-2 rounded-lg border" required />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Talk Description</label>
                <textarea aria-label="Talk Description" name="talk_description" maxLength={5000} rows={5} className="w-full px-4 py-2 rounded-lg border" required></textarea>
              </div>

              <div className="mb-6">
                <label className="block text-sm font-medium mb-2">Talk Language</label>
                <div className="flex space-x-4">
                  <label className="flex items-center space-x-2"><input type="radio" name="talk_language" value="Arabic" required /> <span className="text-gray-700">Arabic</span></label>
                  <label className="flex items-center space-x-2"><input type="radio" name="talk_language" value="English" /> <span className="text-gray-700">English</span></label>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Talk Topic</label>
                <select aria-label="Talk Topic" name="talk_topic" className="w-full px-4 py-2 rounded-lg border" required>
                  <option value="">Select Topic</option>
                  <option value="Technology">Technology</option>
                  <option value="Science">Science</option>
                  <option value="Design">Design</option>
                  <option value="Society">Society</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Talk Tags (Select multiple)</label>
                <div className="grid grid-cols-2 gap-2">
                  {['Innovation', 'Future', 'Art', 'Education', 'Environment'].map(tag => (
                    <label key={tag} className="flex items-center space-x-2">
                      <input type="checkbox" name="talk_tags[]" value={tag} />
                      <span className="text-sm">{tag}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Previous Experience</label>
                <textarea aria-label="Previous Experience" name="experience" maxLength={2000} rows={3} className="w-full px-4 py-2 rounded-lg border"></textarea>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Any Feedback or Suggestions?</label>
                <textarea aria-label="Any Feedback or Suggestions?" name="feedback" maxLength={2000} rows={2} className="w-full px-4 py-2 rounded-lg border"></textarea>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Future Involvement</label>
                <label className="flex items-center space-x-2">
                  <input type="checkbox" name="future_involvement[]" value="Mentorship" />
                  <span className="text-sm">I am interested in future mentorship</span>
                </label>
              </div>

              <div className="flex items-start space-x-2 my-4">
                <input type="checkbox" name="approval" id="approval" className="mt-1 w-4 h-4 text-ted-red" required />
                <label htmlFor="approval" className="text-sm">I agree that this talk meets TEDx regulations and standards.</label>
              </div>

              <button
                disabled={status === 'submitting'}
                type="submit"
                className="w-full bg-ted-red text-white py-4 rounded-xl font-bold flex items-center justify-center space-x-2 hover:bg-red-700 transition-colors"
              >
                <span>{status === 'submitting' ? 'Submitting...' : 'Submit Talk'}</span>
                <FiArrowRight />
              </button>
            </form>
            </> }
          </div>
        </div>
      </div >
    </>
  );
};

export default PublishTalk;
