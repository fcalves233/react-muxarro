import { copy } from './copy.jsx'

/** Translated text for an error thrown by `callApi` (or any other error). */
export function errorMessage(language, error) {
  const errors = copy[language].errors
  return errors[error?.code] ?? errors['request-failed']
}
