// Edit these lists to change the dropdowns. Each complaint maps to a specialty.
module.exports = {
  complaints: {
    'Fever': 'General', 'Cough': 'General', 'Stomach pain': 'General',
    'Rash': 'Skin', 'Acne': 'Skin', 'Allergy': 'Skin',
    'Joint pain': 'Orthopaedic', 'Back pain': 'Orthopaedic', 'Injury': 'Orthopaedic',
  },
  cities: {
    'Karachi': ['Buffer Zone', 'North Nazimabad', 'North Karachi', 'Nazimabad', 'Gulshan-e-Iqbal',
      'Gulistan-e-Jauhar', 'Federal B Area', 'Saddar', 'Clifton', 'Korangi', 'Malir', 'Other'],
    'Hyderabad': ['Latifabad', 'Qasimabad', 'Saddar', 'Other'],
    'Other': ['Other'],
  },
};
