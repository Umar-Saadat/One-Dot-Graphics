const { z } = require('zod');

const blank = (max = 2000) =>
  z.string().trim().max(max).optional().nullable().or(z.literal('')).transform((value) => value || null);

const email = z
  .string()
  .trim()
  .email('Enter a valid email')
  .or(z.literal(''))
  .optional()
  .nullable()
  .transform((value) => value || null);

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a valid date')
  .or(z.literal(''))
  .optional()
  .nullable()
  .transform((value) => value || null);

const optionalId = z
  .union([z.coerce.number().int().positive(), z.literal(''), z.null()])
  .optional()
  .transform((value) => value || null);

const lineItem = z.object({
  productId: optionalId,
  description: z.string().trim().min(1, 'Description is required').max(300),
  quantity: z.coerce.number().positive('Quantity must be greater than zero'),
  unitPrice: z.coerce.number().nonnegative('Price cannot be negative'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'Use at least 8 characters').max(80),
});

const userSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(8, 'Use at least 8 characters').max(80).optional().or(z.literal('')),
  roleId: z.coerce.number().int().positive('Choose a role'),
  phone: blank(30),
  status: z.enum(['active', 'inactive']).optional(),
});

const rolePermissionSchema = z.object({
  permissionIds: z.array(z.coerce.number().int().positive()).default([]),
});

const customerSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  company: blank(160),
  email,
  phone: z.string().trim().min(7, 'Phone is required').max(30),
  address: blank(300),
  city: blank(80),
  notes: blank(2000),
  status: z.enum(['active', 'inactive']).optional(),
});

const documentSchema = z.object({
  customerId: z.coerce.number().int().positive('Choose a customer'),
  items: z.array(lineItem).min(1, 'Add at least one line'),
  discount: z.coerce.number().nonnegative().optional().default(0),
  taxRate: z.coerce.number().min(0).max(100).optional().default(0),
  notes: blank(),
  advanceAmount: z.coerce.number().nonnegative().optional().default(0),
  advanceMethod: z.enum(['cash', 'bank']).optional().default('cash'),
  validUntil: day,
  dueDate: day,
  deadline: day,
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  designInstructions: blank(),
  status: z.string().trim().optional(),
});

const statusSchema = z.object({
  status: z.string().trim().min(1),
});

const productSchema = z.object({
  name: z.string().trim().min(2).max(160),
  sku: z.string().trim().min(2).max(40),
  categoryId: optionalId,
  unit: z.string().trim().min(1).max(30).default('Pcs'),
  salePrice: z.coerce.number().nonnegative(),
  description: blank(),
  isActive: z.boolean().optional(),
});

const inventorySchema = z.object({
  name: z.string().trim().min(2).max(160),
  sku: z.string().trim().min(2).max(40),
  categoryId: optionalId,
  unit: z.string().trim().min(1).max(30),
  quantity: z.coerce.number().nonnegative().optional().default(0),
  minQuantity: z.coerce.number().nonnegative().optional().default(0),
  purchasePrice: z.coerce.number().nonnegative().optional().default(0),
  supplierId: optionalId,
  notes: blank(),
});

const adjustSchema = z.object({
  type: z.enum(['in', 'out', 'adjustment']),
  quantity: z.coerce.number().positive(),
  notes: blank(),
});

const supplierSchema = z.object({
  name: z.string().trim().min(2).max(160),
  contactPerson: blank(120),
  email,
  phone: blank(30),
  address: blank(300),
  status: z.enum(['active', 'inactive']).optional(),
});

const purchaseSchema = z.object({
  supplierId: optionalId,
  inventoryId: z.coerce.number().int().positive('Choose a stock item'),
  quantity: z.coerce.number().positive(),
  unitPrice: z.coerce.number().nonnegative(),
  purchaseDate: day,
  notes: blank(),
});

const materialSchema = z.object({
  inventoryId: z.coerce.number().int().positive(),
  quantity: z.coerce.number().positive(),
});

const jobSchema = z.object({
  orderId: optionalId,
  title: z.string().trim().min(2).max(180),
  description: blank(),
  paperType: blank(80),
  paperSize: blank(80),
  colors: blank(80),
  quantity: z.coerce.number().positive(),
  machine: blank(120),
  employeeId: optionalId,
  status: z.enum(['new', 'pending', 'approved', 'in_production', 'quality_check', 'finishing', 'ready', 'completed', 'cancelled']).optional(),
  startDate: day,
  dueDate: day,
  specifications: blank(),
  materials: z.array(materialSchema).optional().default([]),
});

const paymentSchema = z.object({
  customerId: z.coerce.number().int().positive('Choose a customer'),
  invoiceId: optionalId,
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  method: z.enum(['cash', 'bank']),
  reference: blank(80),
  paymentDate: day,
  notes: blank(),
});

const expenseSchema = z.object({
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().min(2).max(300),
  amount: z.coerce.number().positive(),
  method: z.enum(['cash', 'bank']).optional().default('cash'),
  expenseDate: day,
  vendor: blank(160),
  notes: blank(),
});

const employeeSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email,
  phone: blank(30),
  department: z.string().trim().min(2).max(80),
  designation: z.string().trim().min(2).max(80),
  salary: z.coerce.number().nonnegative().optional().default(0),
  hireDate: day,
  status: z.enum(['active', 'on_leave', 'inactive']).optional(),
  address: blank(300),
});

const settingsSchema = z.object({
  company_name: z.string().trim().min(2).max(160).optional(),
  tagline: z.string().trim().max(160).optional(),
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().max(160).optional(),
  address: z.string().trim().max(300).optional(),
  tax_rate: z.coerce.number().min(0).max(100).optional(),
  currency: z.string().trim().max(10).optional(),
  invoice_footer: z.string().trim().max(400).optional(),
});

module.exports = {
  loginSchema,
  passwordSchema,
  userSchema,
  rolePermissionSchema,
  customerSchema,
  documentSchema,
  statusSchema,
  productSchema,
  inventorySchema,
  adjustSchema,
  supplierSchema,
  purchaseSchema,
  jobSchema,
  paymentSchema,
  expenseSchema,
  employeeSchema,
  settingsSchema,
};
