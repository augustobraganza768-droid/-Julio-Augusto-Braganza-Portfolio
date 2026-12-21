import {configResponse} from '../../server/contact.mjs';

export const onRequestGet = ({env}) => {
  const response = configResponse(env);
  if (response.status === 200) return response;

  const emailOK = v =>
    typeof v === 'string' &&
    v.length <= 254 &&
    /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(v) &&
    !/[\u0000-\u001f\u007f]/.test(v);

  return Response.json({
    code: 'unavailable',
    checks: {
      TURNSTILE_SITE_KEY: Boolean(env.TURNSTILE_SITE_KEY),
      TURNSTILE_SECRET_KEY: Boolean(env.TURNSTILE_SECRET_KEY),
      BREVO_API_KEY: Boolean(env.BREVO_API_KEY),
      CONTACT_FROM: emailOK(env.CONTACT_FROM),
      CONTACT_TO: emailOK(env.CONTACT_TO)
    }
  }, {
    status: 503,
    headers: {'cache-control': 'no-store'}
  });
};
