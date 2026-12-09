/**
 * Request sanitization that works with Express 5.
 *
 * `express-mongo-sanitize` and `xss-clean` both assign to `req.query`, which is
 * a getter-only property in Express 5. That throws
 * "Cannot set property query of #<IncomingMessage> which has only a getter" on
 * every request, so the sanitizers below mutate the request objects in place.
 */

// Keys starting with "$" are MongoDB operators; dots allow operator injection.
const isUnsafeKey = (key) => key.startsWith('$') || key.includes('.');

const sanitizeKeysDeep = (value) => {
  if (Array.isArray(value)) {
    value.forEach(sanitizeKeysDeep);
    return;
  }

  if (value && typeof value === 'object') {
    Object.keys(value).forEach((key) => {
      if (isUnsafeKey(key)) {
        delete value[key];
        return;
      }
      sanitizeKeysDeep(value[key]);
    });
  }
};

// Removes tags while keeping their text content, so stored text stays readable
// and rendering stays safe (e.g. "<script>x</script>" -> "x").
const stripTags = (value) => value.replace(/<[^>]*>/g, '');

const sanitizeObjectValues = (obj) => {
  if (!obj || typeof obj !== 'object') return;

  Object.keys(obj).forEach((key) => {
    const value = obj[key];

    if (typeof value === 'string') {
      obj[key] = stripTags(value);
    } else if (value && typeof value === 'object') {
      if (Array.isArray(value)) {
        value.forEach((entry) => {
          if (typeof entry === 'string' || !entry) return;
          sanitizeObjectValues(entry);
        });
      } else {
        sanitizeObjectValues(value);
      }
    }
  });
};

const sanitizeRequest = (req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    sanitizeKeysDeep(req.body);
    sanitizeObjectValues(req.body);
  }

  if (req.params && typeof req.params === 'object') {
    sanitizeKeysDeep(req.params);
    sanitizeObjectValues(req.params);
  }

  if (req.query && typeof req.query === 'object') {
    sanitizeKeysDeep(req.query);
    sanitizeObjectValues(req.query);
  }

  next();
};

module.exports = { sanitizeRequest };
