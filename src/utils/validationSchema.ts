// utils/validationSchema.ts
import * as Yup from 'yup';

export const nameRegex = /^[a-zA-Z\s]+$/;
export const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
export const addressRegex = /^[a-zA-Z0-9\s,\-]+$/;
export const businessNameRegex = /^[a-zA-Z0-9\s&]+$/;
export const branchNameRegex = /^[a-zA-Z0-9\s]+$/;
export const mobileRegex = /^[0-9]{10}$/;
export const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const serviceNameRegex = /^[a-zA-Z0-9\s\&\(\)\-]+$/;
export const priceRegex = /^\d+(\.\d{1,2})?$/;

const nameValidation = Yup.string()
  .matches(nameRegex, 'Only alphabets and spaces are allowed')
  .min(2, 'Must be at least 2 characters')
  .max(50, 'Cannot exceed 50 characters')
  .required('Required');

const addressValidation = Yup.string()
  .matches(addressRegex, 'Only letters, numbers, spaces, commas, and hyphens allowed (no dots or special characters)')
  .min(5, 'Address must be at least 5 characters')
  .max(150, 'Cannot exceed 150 characters')
  .required('Address is required');

const passwordValidation = Yup.string()
  .matches(passwordRegex, 'Password must contain at least 8 characters, one uppercase, one lowercase, one number and one special character')
  .required('Password is required');

const mobileValidation = Yup.string()
  .matches(mobileRegex, 'Mobile number must be exactly 10 digits')
  .required('Mobile number is required');

export const registrationSchema = Yup.object({
  fullName: nameValidation.required('Full name is required'),

  email: Yup.string()
    .transform((value) => (typeof value === 'string' ? value.trim() : value))
    .email('Invalid email format')
    .required('Email is required'),

  mobile: mobileValidation,

  address: addressValidation,

  password: passwordValidation,

  confirmPassword: Yup.string()
    .oneOf([Yup.ref('password'), ''], 'Passwords must match')
    .required('Confirm password is required'),
  
  coordinates: Yup.array()
    .of(Yup.number())
    .length(2, 'Invalid coordinates'),
});

export const loginSchema = Yup.object().shape({
  email: Yup.string()
    .transform((value) => (typeof value === 'string' ? value.trim() : value))
    .email('Invalid email format')
    .required('Required'),
  password: Yup.string().required('Password required'),
});

export const dhobiRegistrationSchema = (step: number) => {
  switch (step) {
    case 1:
      return Yup.object().shape({
        businessName: Yup.string()
          .matches(businessNameRegex, 'Only alphabets, numbers, spaces, and & allowed')
          .min(2, 'Business name must be at least 2 characters')
          .max(60, 'Cannot exceed 60 characters')
          .required('Business name is required'),
        ownerName: nameValidation.required('Owner name is required'),
        email: Yup.string()
          .transform((value) => (typeof value === 'string' ? value.trim() : value))
          .email('Invalid email format')
          .required('Email is required'),
        mobile: mobileValidation,
        password: passwordValidation,
        address: addressValidation,
      });

    case 2:
      return Yup.object().shape({
        serviceArea: addressValidation.required('Service area is required'),
      });

    case 3:
      return Yup.object().shape({
        services: Yup.array()
          .test(
            'has-valid-service',
            'Please add at least one service with name and price',
            (services) => {
              if (!services || !Array.isArray(services)) return false;
              const validServices = services.filter(s => s && s.name && s.name.trim() !== '' && s.price && !isNaN(Number(s.price)));
              return validServices.length > 0;
            }
          ),
      });
    
    case 4:
      return Yup.object().shape({
        accountHolderName: nameValidation.required('Account holder name is required'),
        bankName: nameValidation.required('Bank name is required'),
        accountNumber: Yup.string()
          .matches(/^\d+$/, 'Account number must be digits only')
          .min(9, 'Must be at least 9 digits')
          .max(18, 'Cannot exceed 18 digits')
          .required('Account number is required'),
        confirmAccountNumber: Yup.string()
          .oneOf([Yup.ref('accountNumber'), ''], 'Account numbers must match')
          .required('Confirm account number is required'),
        ifscCode: Yup.string()
          .matches(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Enter a valid 11-character IFSC code (e.g., SBIN0001234)')
          .required('IFSC code is required'),
        branchName: Yup.string()
          .matches(branchNameRegex, 'Only letters, numbers, and spaces allowed')
          .min(2, 'Must be at least 2 characters')
          .required('Branch name is required'),
        accountType: Yup.string().oneOf(['savings', 'current']).required('Account type is required'),
      });

    default:
      return Yup.object();
  }
};


