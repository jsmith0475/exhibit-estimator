import { SignUp } from '@clerk/clerk-react'

export function Signup() {
  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center px-4">
      <SignUp
        appearance={{
          elements: {
            rootBox: 'mx-auto',
            card: 'bg-gray-800 border-gray-700',
            headerTitle: 'text-white',
            headerSubtitle: 'text-gray-400',
            formButtonPrimary: 'bg-blue-600 hover:bg-blue-700',
            formFieldInput: 'bg-gray-700 border-gray-600 text-white',
            formFieldLabel: 'text-gray-300',
            identityPreviewText: 'text-gray-300',
            identityPreviewEditButton: 'text-blue-400 hover:text-blue-300',
            footerActionLink: 'text-blue-400 hover:text-blue-300',
            socialButtonsBlockButton: 'bg-gray-700 border-gray-600 text-white hover:bg-gray-600',
            dividerLine: 'bg-gray-700',
            dividerText: 'text-gray-400'
          }
        }}
        signInUrl="/login"
        afterSignUpUrl="/"
      />
    </div>
  )
}