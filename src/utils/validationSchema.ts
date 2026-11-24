import * as Yup from 'yup';

export const nameRegex = /^[a-zA-Z]+(?:\s[a-zA-Z]+)*$/;
export const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,32}$/;
export const addressRegex = /^[a-zA-Z0-9]+(?:[\s,\-/#.][a-zA-Z0-9]+)*$/;
export const businessNameRegex = /^[a-zA-Z0-9]+(?:[\s&'-][a-zA-Z0-9]+)*$/;
export const branchNameRegex = /^[a-zA-Z0-9]+(?:\s[a-zA-Z0-9]+)*$/;
export const mobileRegex = /^[6-9][0-9]{9}$/;

export const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.(?:com|in|org|net|edu|gov|co|io|app|info|biz|store|tech|online|dev|me|site|[a-z]{2,6})$/i;
export const serviceNameRegex = /^[a-zA-Z0-9\s\&\(\)\-]+$/;
export const priceRegex = /^(?:[1-9]\d*|0)(?:\.\d{1,2})?$/;

export const emailValidation = Yup.string()
  .transform((value) => (typeof value === 'string' ? value.toLowerCase().trim() : value))
  .matches(emailRegex, 'Please enter a valid email address (e.g. name@example.com)')
  .max(80, 'Email cannot exceed 80 characters')
  .required('Email address is required');

export const nameValidation = Yup.string()
  .transform((value) => (typeof value === 'string' ? value.trim() : value))
  .matches(nameRegex, 'Only letters and single spaces between words allowed')
  .min(2, 'Must be at least 2 characters')
  .max(50, 'Cannot exceed 50 characters')
  .required('Required');

export const addressValidation = Yup.string()
  .transform((value) => (typeof value === 'string' ? value.trim() : value))
  .min(5, 'Address must be at least 5 characters')
  .max(150, 'Cannot exceed 150 characters')
  .required('Address is required');

export const passwordValidation = Yup.string()
  .min(8, 'Password must be at least 8 characters')
  .max(32, 'Password cannot exceed 32 characters')
  .matches(passwordRegex, 'Must contain at least 8 characters, 1 uppercase, 1 lowercase, 1 number & 1 special character (@$!%*?&#)')
  .required('Password is required');

export const mobileValidation = Yup.string()
  .matches(mobileRegex, 'Mobile number must be a valid 10-digit number starting with 6-9')
  .required('Mobile number is required');

export const registrationSchema = Yup.object({
  fullName: nameValidation.required('Full name is required'),
  email: emailValidation,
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
  email: emailValidation,
  password: Yup.string()
    .max(32, 'Password cannot exceed 32 characters')
    .required('Password is required'),
});

export const dhobiRegistrationSchema = (step: number) => {
  switch (step) {
    case 1:
      return Yup.object().shape({
        businessName: Yup.string()
          .transform((value) => (typeof value === 'string' ? value.trim() : value))
          .min(2, 'Business name must be at least 2 characters')
          .max(60, 'Cannot exceed 60 characters')
          .required('Business name is required'),
        ownerName: nameValidation.required('Owner name is required'),
        email: emailValidation,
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
        accountHolderName: Yup.string()
          .transform((value) => (typeof value === 'string' ? value.trim() : value))
          .min(2, 'Account holder name must be at least 2 characters')
          .max(50, 'Cannot exceed 50 characters')
          .required('Account holder name is required'),
        bankName: Yup.string()
          .min(2, 'Bank name must be at least 2 characters')
          .required('Bank name is required'),
        accountNumber: Yup.string()
          .matches(/^\d{9,18}$/, 'Account number must be 9-18 digits')
          .required('Account number is required'),
        confirmAccountNumber: Yup.string()
          .oneOf([Yup.ref('accountNumber')], 'Account numbers must match')
          .required('Confirm account number is required'),
        ifscCode: Yup.string()
          .matches(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'IFSC Code must be valid (e.g. SBIN0001234)')
          .required('IFSC Code is required'),
        branchName: Yup.string()
          .matches(branchNameRegex, 'Branch name contains invalid characters')
          .required('Branch name is required'),
        accountType: Yup.string().required('Account type is required'),
      });

    default:
      return Yup.object({});
  }
};
