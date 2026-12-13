// Send `id` instead of `_id`, and drop `__v`, in every JSON response.
export function cleanJson(schema) {
  schema.set('toJSON', {
    virtuals: true,
    versionKey: false,
    transform: (_doc, ret) => {
      delete ret._id;
      return ret;
    },
  });
}

// Names are unique regardless of case ("Asha" and "asha" are the same person).
export const caseInsensitive = { locale: 'en', strength: 2 };
