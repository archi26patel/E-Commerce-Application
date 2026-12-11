import 'dotenv/config';
import {
  AddressLabel,
  ApprovalStatus,
  DeliveryAssignmentStatus,
  DeliveryDocType,
  DiscountType,
  KycDocumentType,
  KycStatus,
  NotificationType,
  OrderStatus,
  PaymentMethod,
  PaymentState,
  PrismaClient,
  SellerStatus,
  SettlementStatus,
  StorageZone,
  TicketCategory,
  TicketMessageSenderRole,
  TicketPriority,
  TicketStatus,
  UserStatus,
  VehicleType,
  WarehouseStaffRole,
  WarehouseStatus,
} from '@prisma/client';
import { SYSTEM_ROLES } from '../src/constants';
import { hashPassword } from '../src/lib/crypto/password';
import { encryptSensitiveText, hashTokenSha256 } from '../src/lib/crypto/tokens';
import {
  PERMISSIONS,
  ROLE_DESCRIPTIONS,
  ROLE_PERMISSION_MAP,
} from '../src/modules/rbac/permissions';

const prisma = new PrismaClient();

async function seedRolesAndPermissions() {
  for (const perm of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: { module: perm.module, description: perm.description },
      create: {
        code: perm.code,
        module: perm.module,
        description: perm.description,
      },
    });
  }

  const allPermissions = await prisma.permission.findMany();
  const permIdByCode = new Map(allPermissions.map((p) => [p.code, p.id]));

  for (const roleCode of SYSTEM_ROLES) {
    const meta = ROLE_DESCRIPTIONS[roleCode];
    const role = await prisma.role.upsert({
      where: { code: roleCode },
      update: { name: meta.name, description: meta.description, isSystem: true },
      create: {
        code: roleCode,
        name: meta.name,
        description: meta.description,
        isSystem: true,
      },
    });

    const targetPermCodes = ROLE_PERMISSION_MAP[roleCode];
    for (const permCode of targetPermCodes) {
      const permId = permIdByCode.get(permCode);
      if (!permId) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permId } },
        update: {},
        create: { roleId: role.id, permissionId: permId },
      });
    }
  }
}

async function seedSystemSettings() {
  const defaults = [
    {
      key: 'delivery.base_fee_inr',
      value: 25,
      category: 'DELIVERY',
      description: 'Default delivery fee in INR when below free delivery threshold',
    },
    {
      key: 'delivery.free_threshold_inr',
      value: 199,
      category: 'DELIVERY',
      description: 'Cart subtotal threshold in INR for free delivery',
    },
    {
      key: 'checkout.handling_fee_inr',
      value: 5,
      category: 'CHECKOUT',
      description: 'Platform handling fee in INR',
    },
    {
      key: 'checkout.cod_max_amount_inr',
      value: 5000,
      category: 'CHECKOUT',
      description: 'Maximum order total eligible for Cash on Delivery',
    },
    {
      key: 'commission.default_rate_pct',
      value: 10,
      category: 'FINANCE',
      description: 'Default marketplace commission percentage',
    },
    {
      key: 'gst.commission_gst_pct',
      value: 18,
      category: 'FINANCE',
      description: 'GST percentage charged on seller marketplace commission (SAC 998599)',
    },
    {
      key: 'invoice.prefix',
      value: 'QK/26-27/',
      category: 'INVOICE',
      description: 'Sequential financial-year invoice prefix',
    },
  ];

  for (const setting of defaults) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: { description: setting.description, category: setting.category },
      create: setting,
    });
  }
}

async function seedUsersAndCatalog() {
  if (process.env.SEED_DEMO_USERS === 'false') return;

  const devPasswordHash = await hashPassword('Quickora@123');
  const seedUsers: Array<{
    email: string;
    phone: string;
    fullName: string;
    roleCode: (typeof SYSTEM_ROLES)[number];
  }> = [
      {
        email: 'superadmin@quickora.in',
        phone: '9000000001',
        fullName: 'Aarav Sharma (Super Admin)',
        roleCode: 'SUPER_ADMIN',
      },
      {
        email: 'admin@quickora.in',
        phone: '9000000002',
        fullName: 'Priya Nair (Operations Admin)',
        roleCode: 'ADMIN',
      },
      {
        email: 'seller@quickora.in',
        phone: '9000000003',
        fullName: 'Rohan Mehta (FreshMart Seller)',
        roleCode: 'SELLER',
      },
      {
        email: 'seller2@quickora.in',
        phone: '9000000009',
        fullName: 'Suresh Rao (DailyNeeds Seller)',
        roleCode: 'SELLER',
      },
      {
        email: 'wh.manager@quickora.in',
        phone: '9000000004',
        fullName: 'Vikram Joshi (Dark Store Manager)',
        roleCode: 'WAREHOUSE_MANAGER',
      },
      {
        email: 'wh.staff@quickora.in',
        phone: '9000000005',
        fullName: 'Kiran Patel (Warehouse Picker)',
        roleCode: 'WAREHOUSE_STAFF',
      },
      {
        email: 'rider@quickora.in',
        phone: '9000000006',
        fullName: 'Arjun Verma (Delivery Partner)',
        roleCode: 'DELIVERY_PARTNER',
      },
      {
        email: 'support@quickora.in',
        phone: '9000000007',
        fullName: 'Neha Gupta (Support Lead)',
        roleCode: 'CUSTOMER_SUPPORT',
      },
      {
        email: 'customer@quickora.in',
        phone: '9000000008',
        fullName: 'Ananya Iyer (Customer)',
        roleCode: 'CUSTOMER',
      },
    ];

  const roles = await prisma.role.findMany();
  const roleMap = new Map(roles.map((r) => [r.code, r.id]));
  const userByPhone = new Map<string, string>();

  for (const item of seedUsers) {
    const user = await prisma.user.upsert({
      where: { phone: item.phone },
      update: { email: item.email, isPhoneVerified: true, status: UserStatus.ACTIVE },
      create: {
        email: item.email,
        phone: item.phone,
        passwordHash: devPasswordHash,
        isPhoneVerified: true,
        isEmailVerified: true,
        status: UserStatus.ACTIVE,
        profile: { create: { fullName: item.fullName } },
      },
    });
    userByPhone.set(item.phone, user.id);

    const roleId = roleMap.get(item.roleCode);
    if (roleId) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId } },
        update: {},
        create: { userId: user.id, roleId },
      });
    }
  }

  const customerUserId = userByPhone.get('9000000008')!;
  const seller1UserId = userByPhone.get('9000000003')!;
  const seller2UserId = userByPhone.get('9000000009')!;

  // Default Customer Address in Bandra Mumbai
  const existingAddr = await prisma.userAddress.findFirst({
    where: { userId: customerUserId },
  });
  if (!existingAddr) {
    await prisma.userAddress.create({
      data: {
        userId: customerUserId,
        label: AddressLabel.HOME,
        recipientName: 'Ananya Iyer',
        phone: '9000000008',
        line1: '402 Sea Breeze Apartments, Hill Road',
        landmark: 'Near Mehboob Studio',
        city: 'Mumbai',
        state: 'Maharashtra',
        stateCode: '27',
        pincode: '400050',
        latitude: 19.0554,
        longitude: 72.8266,
        isDefault: true,
      },
    });
  }

  // Warehouses / Dark Stores
  const warehouses = [
    {
      code: 'WH-MUM-BND',
      name: 'Bandra West Dark Store',
      addressLine: '14 Turner Road, Bandra West',
      city: 'Mumbai',
      state: 'Maharashtra',
      stateCode: '27',
      pincode: '400050',
      latitude: 19.0596,
      longitude: 72.8295,
      serviceableRadiusKm: 6,
      status: WarehouseStatus.ACTIVE,
    },
    {
      code: 'WH-BLR-IND',
      name: 'Indiranagar Dark Store',
      addressLine: '100 Feet Road, HAL 2nd Stage',
      city: 'Bengaluru',
      state: 'Karnataka',
      stateCode: '29',
      pincode: '560038',
      latitude: 12.9784,
      longitude: 77.6408,
      serviceableRadiusKm: 6,
      status: WarehouseStatus.ACTIVE,
    },
    {
      code: 'WH-DEL-SKT',
      name: 'Saket District Dark Store',
      addressLine: 'Press Enclave Marg, Saket',
      city: 'New Delhi',
      state: 'Delhi',
      stateCode: '07',
      pincode: '110017',
      latitude: 28.5245,
      longitude: 77.2066,
      serviceableRadiusKm: 6,
      status: WarehouseStatus.ACTIVE,
    },
  ];

  const warehouseByCode = new Map<string, string>();
  for (const wh of warehouses) {
    const saved = await prisma.warehouse.upsert({
      where: { code: wh.code },
      update: wh,
      create: wh,
    });
    warehouseByCode.set(wh.code, saved.id);
  }

  // Sellers
  const seller1 = await prisma.seller.upsert({
    where: { sellerCode: 'SEL-FRESHMART' },
    update: { status: SellerStatus.ACTIVE, kycStatus: KycStatus.APPROVED },
    create: {
      userId: seller1UserId,
      sellerCode: 'SEL-FRESHMART',
      storeName: 'FreshMart Organics Pvt Ltd',
      gstin: '27AABCU9603R1ZM',
      stateCode: '27',
      status: SellerStatus.ACTIVE,
      kycStatus: KycStatus.APPROVED,
      approvedAt: new Date(),
    },
  });

  await prisma.sellerBusinessProfile.upsert({
    where: { sellerId: seller1.id },
    update: {},
    create: {
      sellerId: seller1.id,
      legalName: 'FreshMart Organics Private Limited',
      tradeName: 'FreshMart Organics',
      businessType: 'PRIVATE_LIMITED',
      gstin: '27AABCU9603R1ZM',
      panMasked: 'AA******1Z',
      panEncrypted: encryptSensitiveText('AABCU9603R'),
      fssaiNumber: '11524001000234',
      pickupAddress: 'Unit 12, Bandra Agro Park, Mumbai',
      stateCode: '27',
      pincode: '400050',
      supportEmail: 'ops@freshmart.in',
      supportPhone: '9000000003',
    },
  });

  const s1BankCount = await prisma.sellerBankAccount.count({ where: { sellerId: seller1.id } });
  if (s1BankCount === 0) {
    await prisma.sellerBankAccount.create({
      data: {
        sellerId: seller1.id,
        accountHolderName: 'FreshMart Organics Pvt Ltd',
        accountNumberMasked: 'XXXXXXXX4321',
        accountNumberEncrypted: encryptSensitiveText('5010023498764321'),
        ifscCode: 'HDFC0000123',
        bankName: 'HDFC Bank',
        isVerified: true,
        isPrimary: true,
      },
    });
  }

  for (const docType of [
    KycDocumentType.GST_CERT,
    KycDocumentType.PAN,
    KycDocumentType.CANCELLED_CHEQUE,
    KycDocumentType.ADDRESS_PROOF,
  ]) {
    await prisma.sellerKycDocument.upsert({
      where: { sellerId_docType: { sellerId: seller1.id, docType } },
      update: {},
      create: {
        sellerId: seller1.id,
        docType,
        fileKey: `seed/kyc/${seller1.sellerCode}/${docType.toLowerCase()}.pdf`,
        fileName: `${docType.toLowerCase()}.pdf`,
        mimeType: 'application/pdf',
        status: KycStatus.APPROVED,
        reviewedAt: new Date(),
      },
    });
  }

  const seller2 = await prisma.seller.upsert({
    where: { sellerCode: 'SEL-DAILYNEEDS' },
    update: { status: SellerStatus.ACTIVE, kycStatus: KycStatus.APPROVED },
    create: {
      userId: seller2UserId,
      sellerCode: 'SEL-DAILYNEEDS',
      storeName: 'DailyNeeds Retail India',
      gstin: '29AABCU9603R1ZN',
      stateCode: '29',
      status: SellerStatus.ACTIVE,
      kycStatus: KycStatus.APPROVED,
      approvedAt: new Date(),
    },
  });

  // Associate sellers with dark stores
  for (const whId of warehouseByCode.values()) {
    await prisma.sellerWarehouse.upsert({
      where: { sellerId_warehouseId: { sellerId: seller1.id, warehouseId: whId } },
      update: { isActive: true },
      create: { sellerId: seller1.id, warehouseId: whId },
    });
    await prisma.sellerWarehouse.upsert({
      where: { sellerId_warehouseId: { sellerId: seller2.id, warehouseId: whId } },
      update: { isActive: true },
      create: { sellerId: seller2.id, warehouseId: whId },
    });
  }

  // Categories
  const categoryDefs = [
    {
      name: 'Fresh Vegetables & Fruits',
      slug: 'fresh-vegetables-fruits',
      imageUrl: '/images/catalog/vegetables.svg',
      defaultHsn: '0702',
      defaultGstRate: 0,
      sortOrder: 1,
    },
    {
      name: 'Dairy, Bread & Eggs',
      slug: 'dairy-bread-eggs',
      imageUrl: '/images/catalog/dairy.svg',
      defaultHsn: '0401',
      defaultGstRate: 5,
      sortOrder: 2,
    },
    {
      name: 'Snacks & Munchies',
      slug: 'snacks-munchies',
      imageUrl: '/images/catalog/snacks.svg',
      defaultHsn: '2106',
      defaultGstRate: 12,
      sortOrder: 3,
    },
    {
      name: 'Cold Drinks & Juices',
      slug: 'cold-drinks-juices',
      imageUrl: '/images/catalog/beverages.svg',
      defaultHsn: '2202',
      defaultGstRate: 12,
      sortOrder: 4,
    },
    {
      name: 'Atta, Rice & Dal',
      slug: 'atta-rice-dal',
      imageUrl: '/images/catalog/staples.svg',
      defaultHsn: '1101',
      defaultGstRate: 5,
      sortOrder: 5,
    },
    {
      name: 'Personal Care',
      slug: 'personal-care',
      imageUrl: '/images/catalog/care.svg',
      defaultHsn: '3304',
      defaultGstRate: 18,
      sortOrder: 6,
    },
  ];

  const categoryBySlug = new Map<string, string>();
  for (const cat of categoryDefs) {
    const saved = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: cat,
      create: cat,
    });
    categoryBySlug.set(cat.slug, saved.id);
  }

  // Brands
  const brandDefs = [
    { name: 'FarmFresh', slug: 'farmfresh' },
    { name: 'Amul', slug: 'amul' },
    { name: 'Britannia', slug: 'britannia' },
    { name: 'Tata Sampann', slug: 'tata-sampann' },
    { name: 'Paper Boat', slug: 'paper-boat' },
    { name: 'Minimalist', slug: 'minimalist' },
  ];

  const brandBySlug = new Map<string, string>();
  for (const b of brandDefs) {
    const saved = await prisma.brand.upsert({
      where: { slug: b.slug },
      update: { name: b.name, isVerified: true, isActive: true },
      create: { name: b.name, slug: b.slug, isVerified: true, isActive: true },
    });
    brandBySlug.set(b.slug, saved.id);
  }

  // Products + Variants + Images + Per-Warehouse Inventory
  const productCatalog = [
    {
      slug: 'ratnagiri-alphonso-mango',
      name: 'Ratnagiri Alphonso Mango (Naturally Ripened)',
      shortDescription: 'Handpicked GI-tagged Devgad/Ratnagiri mangoes, carbide-free.',
      categorySlug: 'fresh-vegetables-fruits',
      brandSlug: 'farmfresh',
      sellerId: seller1.id,
      hsnCode: '0804',
      gstRate: 0,
      isPerishable: true,
      isVeg: true,
      isFeatured: true,
      isBestSeller: true,
      imageUrl: '/images/catalog/mango.svg',
      variants: [
        {
          sku: 'FF-MNG-500',
          title: '500 g (2-3 pcs)',
          unitValue: 500,
          unitMeasure: 'g',
          mrp: 299,
          sellingPrice: 229,
          isDefault: true,
        },
        {
          sku: 'FF-MNG-1000',
          title: '1 kg (4-6 pcs)',
          unitValue: 1,
          unitMeasure: 'kg',
          mrp: 580,
          sellingPrice: 439,
          isDefault: false,
        },
      ],
      stock: { 'WH-MUM-BND': 35, 'WH-BLR-IND': 20, 'WH-DEL-SKT': 15 },
    },
    {
      slug: 'organic-hybrid-tomatoes',
      name: 'Organic Hybrid Tomatoes',
      shortDescription: 'Firm, juicy farm-fresh red tomatoes sorted daily.',
      categorySlug: 'fresh-vegetables-fruits',
      brandSlug: 'farmfresh',
      sellerId: seller1.id,
      hsnCode: '0702',
      gstRate: 0,
      isPerishable: true,
      isVeg: true,
      isFeatured: true,
      isBestSeller: true,
      imageUrl: '/images/catalog/tomato.svg',
      variants: [
        {
          sku: 'FF-TOM-500',
          title: '500 g',
          unitValue: 500,
          unitMeasure: 'g',
          mrp: 45,
          sellingPrice: 32,
          isDefault: true,
        },
        {
          sku: 'FF-TOM-1000',
          title: '1 kg',
          unitValue: 1,
          unitMeasure: 'kg',
          mrp: 85,
          sellingPrice: 59,
          isDefault: false,
        },
      ],
      stock: { 'WH-MUM-BND': 60, 'WH-BLR-IND': 45, 'WH-DEL-SKT': 50 },
    },
    {
      slug: 'amul-taaza-toned-milk',
      name: 'Amul Taaza Toned Fresh Milk',
      shortDescription: 'Pasteurized UHT toned milk tetra pack, no preservatives.',
      categorySlug: 'dairy-bread-eggs',
      brandSlug: 'amul',
      sellerId: seller1.id,
      hsnCode: '0401',
      gstRate: 0,
      isPerishable: true,
      isVeg: true,
      isFeatured: true,
      isBestSeller: true,
      imageUrl: '/images/catalog/milk.svg',
      variants: [
        {
          sku: 'AM-MLK-500',
          title: '500 ml Pouch',
          unitValue: 500,
          unitMeasure: 'ml',
          mrp: 28,
          sellingPrice: 27,
          isDefault: true,
        },
        {
          sku: 'AM-MLK-1000',
          title: '1 L Tetra Pack',
          unitValue: 1,
          unitMeasure: 'l',
          mrp: 74,
          sellingPrice: 70,
          isDefault: false,
        },
      ],
      stock: { 'WH-MUM-BND': 90, 'WH-BLR-IND': 70, 'WH-DEL-SKT': 80 },
    },
    {
      slug: 'britannia-whole-wheat-bread',
      name: 'Britannia 100% Whole Wheat Bread',
      shortDescription: 'Soft stone-ground whole wheat sandwich slices.',
      categorySlug: 'dairy-bread-eggs',
      brandSlug: 'britannia',
      sellerId: seller2.id,
      hsnCode: '1905',
      gstRate: 5,
      isPerishable: true,
      isVeg: true,
      isFeatured: false,
      isBestSeller: true,
      imageUrl: '/images/catalog/bread.svg',
      variants: [
        {
          sku: 'BR-BRD-400',
          title: '400 g Loaf',
          unitValue: 400,
          unitMeasure: 'g',
          mrp: 55,
          sellingPrice: 49,
          isDefault: true,
        },
      ],
      stock: { 'WH-MUM-BND': 40, 'WH-BLR-IND': 30, 'WH-DEL-SKT': 25 },
    },
    {
      slug: 'crispy-masala-banana-chips',
      name: 'Kerala Crispy Masala Banana Chips',
      shortDescription: 'Thinly sliced Nendran bananas fried in pure coconut oil.',
      categorySlug: 'snacks-munchies',
      brandSlug: 'farmfresh',
      sellerId: seller2.id,
      hsnCode: '2106',
      gstRate: 12,
      isPerishable: false,
      isVeg: true,
      isFeatured: true,
      isBestSeller: false,
      imageUrl: '/images/catalog/chips.svg',
      variants: [
        {
          sku: 'SN-CHP-150',
          title: '150 g Pack',
          unitValue: 150,
          unitMeasure: 'g',
          mrp: 85,
          sellingPrice: 69,
          isDefault: true,
        },
      ],
      stock: { 'WH-MUM-BND': 50, 'WH-BLR-IND': 40, 'WH-DEL-SKT': 0 },
    },
    {
      slug: 'paper-boat-aamras-drink',
      name: 'Paper Boat Aamras Mango Drink',
      shortDescription: 'Thick traditional mango pulp drink with zero added colors.',
      categorySlug: 'cold-drinks-juices',
      brandSlug: 'paper-boat',
      sellerId: seller2.id,
      hsnCode: '2202',
      gstRate: 12,
      isPerishable: false,
      isVeg: true,
      isFeatured: true,
      isBestSeller: true,
      imageUrl: '/images/catalog/juice.svg',
      variants: [
        {
          sku: 'PB-AAM-250',
          title: '250 ml Pack',
          unitValue: 250,
          unitMeasure: 'ml',
          mrp: 35,
          sellingPrice: 30,
          isDefault: true,
        },
        {
          sku: 'PB-AAM-1000',
          title: '1 L Family Pack',
          unitValue: 1,
          unitMeasure: 'l',
          mrp: 120,
          sellingPrice: 99,
          isDefault: false,
        },
      ],
      stock: { 'WH-MUM-BND': 45, 'WH-BLR-IND': 35, 'WH-DEL-SKT': 40 },
    },
    {
      slug: 'tata-sampann-chakki-atta',
      name: 'Tata Sampann MP Sharbati Chakki Atta',
      shortDescription: '100% MP Sharbati whole wheat flour for soft rotis.',
      categorySlug: 'atta-rice-dal',
      brandSlug: 'tata-sampann',
      sellerId: seller1.id,
      hsnCode: '1101',
      gstRate: 5,
      isPerishable: false,
      isVeg: true,
      isFeatured: false,
      isBestSeller: true,
      imageUrl: '/images/catalog/atta.svg',
      variants: [
        {
          sku: 'TS-ATT-5KG',
          title: '5 kg Pack',
          unitValue: 5,
          unitMeasure: 'kg',
          mrp: 310,
          sellingPrice: 265,
          isDefault: true,
        },
      ],
      stock: { 'WH-MUM-BND': 25, 'WH-BLR-IND': 22, 'WH-DEL-SKT': 30 },
    },
    {
      slug: 'tata-sampann-basmati-rice',
      name: 'Tata Sampann Aged Basmati Rice',
      shortDescription: 'Extra-long slender aromatic grains aged 18 months.',
      categorySlug: 'atta-rice-dal',
      brandSlug: 'tata-sampann',
      sellerId: seller1.id,
      hsnCode: '1006',
      gstRate: 5,
      isPerishable: false,
      isVeg: true,
      isFeatured: true,
      isBestSeller: false,
      imageUrl: '/images/catalog/rice.svg',
      variants: [
        {
          sku: 'TS-RIC-1KG',
          title: '1 kg Pouch',
          unitValue: 1,
          unitMeasure: 'kg',
          mrp: 185,
          sellingPrice: 149,
          isDefault: true,
        },
      ],
      stock: { 'WH-MUM-BND': 30, 'WH-BLR-IND': 18, 'WH-DEL-SKT': 25 },
    },
    {
      slug: 'south-indian-filter-coffee-decoction',
      name: 'Malnad Roast South Indian Filter Coffee',
      shortDescription: '80:20 Arabica & Chicory medium-dark roast fresh brew.',
      categorySlug: 'cold-drinks-juices',
      brandSlug: 'farmfresh',
      sellerId: seller2.id,
      hsnCode: '0901',
      gstRate: 5,
      isPerishable: false,
      isVeg: true,
      isFeatured: false,
      isBestSeller: false,
      imageUrl: '/images/catalog/coffee.svg',
      variants: [
        {
          sku: 'CF-MLN-200',
          title: '200 g Pack',
          unitValue: 200,
          unitMeasure: 'g',
          mrp: 210,
          sellingPrice: 175,
          isDefault: true,
        },
      ],
      // Note: Exclusively stocked in Bengaluru (proves location-based availability!)
      stock: { 'WH-MUM-BND': 0, 'WH-BLR-IND': 40, 'WH-DEL-SKT': 0 },
    },
    {
      slug: 'minimalist-spf50-sunscreen',
      name: 'Minimalist Multi-Vitamin SPF 50 Sunscreen',
      shortDescription: 'Broad-spectrum PA++++ lightweight lotion with zero white cast.',
      categorySlug: 'personal-care',
      brandSlug: 'minimalist',
      sellerId: seller2.id,
      hsnCode: '3304',
      gstRate: 18,
      isPerishable: false,
      isVeg: true,
      isFeatured: true,
      isBestSeller: true,
      imageUrl: '/images/catalog/sunscreen.svg',
      variants: [
        {
          sku: 'MN-SPF-50',
          title: '50 g Tube',
          unitValue: 50,
          unitMeasure: 'g',
          mrp: 399,
          sellingPrice: 349,
          isDefault: true,
        },
      ],
      // Stocked in Bengaluru & Delhi only (unavailable in Bandra!)
      stock: { 'WH-MUM-BND': 0, 'WH-BLR-IND': 28, 'WH-DEL-SKT': 32 },
    },
  ];

  const variantIdBySku = new Map<string, string>();
  for (const item of productCatalog) {
    const categoryId = categoryBySlug.get(item.categorySlug)!;
    const brandId = brandBySlug.get(item.brandSlug) ?? null;

    const product = await prisma.product.upsert({
      where: { slug: item.slug },
      update: {
        name: item.name,
        shortDescription: item.shortDescription,
        approvalStatus: ApprovalStatus.APPROVED,
        isActive: true,
        isFeatured: item.isFeatured,
        isBestSeller: item.isBestSeller,
      },
      create: {
        sellerId: item.sellerId,
        categoryId,
        brandId,
        name: item.name,
        slug: item.slug,
        shortDescription: item.shortDescription,
        description: `${item.shortDescription} Sourced and fulfilled directly from verified QUICKORA dark stores.`,
        hsnCode: item.hsnCode,
        gstRate: item.gstRate,
        isPerishable: item.isPerishable,
        isVeg: item.isVeg,
        isFeatured: item.isFeatured,
        isBestSeller: item.isBestSeller,
        approvalStatus: ApprovalStatus.APPROVED,
        isActive: true,
      },
    });

    // Primary Image
    const existingImages = await prisma.productImage.count({ where: { productId: product.id } });
    if (existingImages === 0) {
      await prisma.productImage.create({
        data: {
          productId: product.id,
          url: item.imageUrl,
          altText: item.name,
          isPrimary: true,
          sortOrder: 0,
        },
      });
    }

    for (const v of item.variants) {
      const variant = await prisma.productVariant.upsert({
        where: { sku: v.sku },
        update: {
          title: v.title,
          mrp: v.mrp,
          sellingPrice: v.sellingPrice,
          isDefault: v.isDefault,
        },
        create: {
          productId: product.id,
          sku: v.sku,
          title: v.title,
          unitValue: v.unitValue,
          unitMeasure: v.unitMeasure,
          mrp: v.mrp,
          sellingPrice: v.sellingPrice,
          isDefault: v.isDefault,
        },
      });
      variantIdBySku.set(v.sku, variant.id);

      for (const [whCode, qty] of Object.entries(item.stock)) {
        const warehouseId = warehouseByCode.get(whCode);
        if (!warehouseId) continue;
        await prisma.warehouseInventory.upsert({
          where: {
            warehouseId_variantId_sellerId: {
              warehouseId,
              variantId: variant.id,
              sellerId: item.sellerId,
            },
          },
          update: {
            totalQuantity: qty,
            availableQuantity: qty,
          },
          create: {
            warehouseId,
            variantId: variant.id,
            sellerId: item.sellerId,
            binCode: 'A1-R1-B1',
            totalQuantity: qty,
            availableQuantity: qty,
            reorderLevel: 10,
          },
        });
      }
    }
  }

  // Coupons & Promotional Campaigns
  const now = new Date();
  const nextYear = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
  const couponDefs = [
    {
      code: 'QUICK50',
      title: 'Flat ₹50 Off on Fresh Groceries',
      description: 'Valid on orders above ₹299',
      discountType: DiscountType.FLAT,
      discountValue: 50,
      minOrderAmount: 299,
      startsAt: now,
      endsAt: nextYear,
    },
    {
      code: 'FRESH20',
      title: '20% Off up to ₹100',
      description: 'Save 20% on baskets above ₹399',
      discountType: DiscountType.PERCENTAGE,
      discountValue: 20,
      maxDiscountAmount: 100,
      minOrderAmount: 399,
      startsAt: now,
      endsAt: nextYear,
    },
    {
      code: 'FREEDEL',
      title: 'Free Express Delivery',
      description: 'Waives delivery fee on orders above ₹99',
      discountType: DiscountType.FREE_DELIVERY,
      discountValue: 25,
      minOrderAmount: 99,
      startsAt: now,
      endsAt: nextYear,
    },
  ];
  for (const c of couponDefs) {
    await prisma.coupon.upsert({
      where: { code: c.code },
      update: c,
      create: c,
    });
  }

  const existingCampaigns = await prisma.promotionalCampaign.count();
  if (existingCampaigns === 0) {
    await prisma.promotionalCampaign.createMany({
      data: [
        {
          title: 'Farm-Fresh Produce in 12 Minutes',
          subtitle: 'Handpicked mangoes, tomatoes & daily dairy straight from nearby dark stores.',
          badgeText: 'EXPRESS 12 MIN',
          bannerImageUrl: '/images/catalog/banner-hero.svg',
          targetUrl: '/categories/fresh-vegetables-fruits',
          placement: 'HERO',
          sortOrder: 1,
        },
        {
          title: 'Use code QUICK50 for ₹50 Instant Off',
          subtitle: 'Applicable on orders above ₹299 across verified QUICKORA sellers.',
          badgeText: 'SAVE ₹50',
          bannerImageUrl: '/images/catalog/snacks.svg',
          targetUrl: '/offers',
          placement: 'PROMO',
          sortOrder: 2,
        },
      ],
    });
  }

  // Sample Delivered Order for Customer Order History UI & Verified Reviews
  const whMumId = warehouseByCode.get('WH-MUM-BND')!;
  const whBlrId = warehouseByCode.get('WH-BLR-IND')!;
  const whDelId = warehouseByCode.get('WH-DEL-SKT')!;
  const whMgrId = userByPhone.get('9000000004');
  const whStaffId = userByPhone.get('9000000005');

  for (const whId of [whMumId, whBlrId, whDelId]) {
    for (const bin of [
      { binCode: 'A1-01', zone: StorageZone.AMBIENT, aisle: 'A1', rack: 'R1', shelf: 'S1' },
      { binCode: 'C1-01', zone: StorageZone.CHILLED, aisle: 'C1', rack: 'R1', shelf: 'S1' },
      { binCode: 'F1-01', zone: StorageZone.FROZEN, aisle: 'F1', rack: 'R1', shelf: 'S1' },
    ]) {
      await prisma.warehouseLocation.upsert({
        where: { warehouseId_binCode: { warehouseId: whId, binCode: bin.binCode } },
        update: {},
        create: { warehouseId: whId, ...bin },
      });
    }
  }

  if (whMgrId) {
    await prisma.warehouseStaff.upsert({
      where: { warehouseId_userId: { warehouseId: whMumId, userId: whMgrId } },
      update: { staffRole: WarehouseStaffRole.MANAGER, isActive: true },
      create: { warehouseId: whMumId, userId: whMgrId, staffRole: WarehouseStaffRole.MANAGER },
    });
  }
  if (whStaffId) {
    await prisma.warehouseStaff.upsert({
      where: { warehouseId_userId: { warehouseId: whMumId, userId: whStaffId } },
      update: { staffRole: WarehouseStaffRole.PICKER, isActive: true },
      create: { warehouseId: whMumId, userId: whStaffId, staffRole: WarehouseStaffRole.PICKER },
    });
  }

  const mangoVar = variantIdBySku.get('FF-MNG-500');
  const milkVar = variantIdBySku.get('AM-MLK-1000');
  if (mangoVar) {
    await prisma.stockBatch.upsert({
      where: {
        warehouseId_variantId_batchNumber: {
          warehouseId: whMumId,
          variantId: mangoVar,
          batchNumber: 'BATCH-MNG-2026A',
        },
      },
      update: {},
      create: {
        warehouseId: whMumId,
        variantId: mangoVar,
        sellerId: seller1.id,
        batchNumber: 'BATCH-MNG-2026A',
        mfgDate: new Date(Date.now() - 2 * 86400000),
        expiryDate: new Date(Date.now() + 5 * 86400000),
        quantityReceived: 45,
        quantityRemaining: 45,
        unitCost: 175,
      },
    });
    await prisma.stockBatch.upsert({
      where: {
        warehouseId_variantId_batchNumber: {
          warehouseId: whDelId,
          variantId: mangoVar,
          batchNumber: 'BATCH-MNG-EXPIRED',
        },
      },
      update: {},
      create: {
        warehouseId: whDelId,
        variantId: mangoVar,
        sellerId: seller1.id,
        batchNumber: 'BATCH-MNG-EXPIRED',
        mfgDate: new Date(Date.now() - 20 * 86400000),
        expiryDate: new Date(Date.now() - 2 * 86400000),
        quantityReceived: 6,
        quantityRemaining: 6,
        unitCost: 175,
      },
    });
  }
  if (milkVar) {
    await prisma.stockBatch.upsert({
      where: {
        warehouseId_variantId_batchNumber: {
          warehouseId: whMumId,
          variantId: milkVar,
          batchNumber: 'BATCH-MLK-2026B',
        },
      },
      update: {},
      create: {
        warehouseId: whMumId,
        variantId: milkVar,
        sellerId: seller1.id,
        batchNumber: 'BATCH-MLK-2026B',
        mfgDate: new Date(Date.now() - 1 * 86400000),
        expiryDate: new Date(Date.now() + 18 * 86400000),
        quantityReceived: 60,
        quantityRemaining: 60,
        unitCost: 58,
      },
    });
  }

  const movementCount = await prisma.inventoryMovement.count();
  if (movementCount === 0 && mangoVar) {
    await prisma.inventoryMovement.create({
      data: {
        warehouseId: whMumId,
        variantId: mangoVar,
        sellerId: seller1.id,
        movementType: 'INWARD',
        quantityDelta: 45,
        beforeAvailable: 0,
        afterAvailable: 45,
        referenceType: 'SEED_INWARD',
        referenceId: 'BATCH-MNG-2026A',
        notes: 'Initial seeded dark store batch inward',
        actorId: whMgrId ?? null,
      },
    });
  }

  const existingOrder = await prisma.order.findUnique({
    where: { orderNumber: 'QK-2026-100001' },
  });
  if (!existingOrder) {
    const whId = warehouseByCode.get('WH-MUM-BND')!;
    const mangoVariantId = variantIdBySku.get('FF-MNG-500')!;
    const milkVariantId = variantIdBySku.get('AM-MLK-1000')!;

    await prisma.order.create({
      data: {
        orderNumber: 'QK-2026-100001',
        userId: customerUserId,
        idempotencyKey: 'seed-order-100001',
        status: OrderStatus.DELIVERED,
        paymentMethod: PaymentMethod.COD,
        paymentStatus: PaymentState.PAID,
        subtotalAmount: 299,
        discountAmount: 0,
        deliveryFee: 0,
        handlingFee: 5,
        taxAmount: 0,
        totalAmount: 304,
        address: {
          create: {
            recipientName: 'Ananya Iyer',
            phone: '9000000008',
            line1: '402 Sea Breeze Apartments, Hill Road',
            city: 'Mumbai',
            state: 'Maharashtra',
            stateCode: '27',
            pincode: '400050',
            latitude: 19.0554,
            longitude: 72.8266,
          },
        },
        fulfillmentOrders: {
          create: {
            childOrderNumber: 'QK-2026-100001-C1',
            warehouseId: whId,
            sellerId: seller1.id,
            status: OrderStatus.DELIVERED,
            subtotalAmount: 299,
            taxAmount: 0,
            totalAmount: 299,
            deliveryOtpHash: hashTokenSha256('4829'),
            deliveredAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
          },
        },
        statusHistory: {
          create: [
            {
              toStatus: OrderStatus.PLACED,
              actorId: customerUserId,
              actorRole: 'CUSTOMER',
              notes: 'Order placed via COD',
            },
            {
              fromStatus: OrderStatus.PLACED,
              toStatus: OrderStatus.CONFIRMED,
              actorRole: 'SYSTEM',
              notes: 'Inventory reserved',
            },
            {
              fromStatus: OrderStatus.CONFIRMED,
              toStatus: OrderStatus.DELIVERED,
              actorRole: 'DELIVERY_PARTNER',
              notes: 'Delivered with OTP verification',
            },
          ],
        },
      },
    });

    const createdChild = await prisma.fulfillmentOrder.findUnique({
      where: { childOrderNumber: 'QK-2026-100001-C1' },
      include: { parentOrder: true },
    });

    if (createdChild) {
      await prisma.orderItem.createMany({
        data: [
          {
            parentOrderId: createdChild.parentOrderId,
            fulfillmentOrderId: createdChild.id,
            variantId: mangoVariantId,
            sku: 'FF-MNG-500',
            productName: 'Ratnagiri Alphonso Mango (Naturally Ripened)',
            variantTitle: '500 g (2-3 pcs)',
            hsnCode: '0804',
            quantity: 1,
            unitMrp: 299,
            unitPrice: 229,
            taxableAmount: 229,
            gstRate: 0,
            cgstAmount: 0,
            sgstAmount: 0,
            igstAmount: 0,
            lineTotal: 229,
          },
          {
            parentOrderId: createdChild.parentOrderId,
            fulfillmentOrderId: createdChild.id,
            variantId: milkVariantId,
            sku: 'AM-MLK-1000',
            productName: 'Amul Taaza Toned Fresh Milk',
            variantTitle: '1 L Tetra Pack',
            hsnCode: '0401',
            quantity: 1,
            unitMrp: 74,
            unitPrice: 70,
            taxableAmount: 70,
            gstRate: 0,
            cgstAmount: 0,
            sgstAmount: 0,
            igstAmount: 0,
            lineTotal: 70,
          },
        ],
      });
    }
  }

  const seededChildOrder = await prisma.fulfillmentOrder.findUnique({
    where: { childOrderNumber: 'QK-2026-100001-C1' },
  });

  if (seededChildOrder) {
    const settlement = await prisma.sellerSettlement.upsert({
      where: { settlementNumber: 'SET-2026-0001' },
      update: {},
      create: {
        settlementNumber: 'SET-2026-0001',
        sellerId: seller1.id,
        periodStart: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        periodEnd: new Date(),
        grossTotal: 299,
        commissionTotal: 35.28,
        deductionsTotal: 0,
        netPayout: 263.72,
        status: SettlementStatus.PAID,
      },
    });

    await prisma.sellerCommission.upsert({
      where: { fulfillmentOrderId: seededChildOrder.id },
      update: {},
      create: {
        fulfillmentOrderId: seededChildOrder.id,
        sellerId: seller1.id,
        settlementId: settlement.id,
        grossAmount: 299,
        commissionRate: 10,
        commissionAmount: 29.9,
        gstOnCommission: 5.38,
        netSellerPayable: 263.72,
        status: 'SETTLED',
      },
    });

    const payoutCount = await prisma.sellerPayout.count({
      where: { settlementId: settlement.id },
    });
    if (payoutCount === 0) {
      await prisma.sellerPayout.create({
        data: {
          settlementId: settlement.id,
          sellerId: seller1.id,
          amount: 263.72,
          utrNumber: 'UTR20261210HDFC001',
          bankAccountMasked: 'XXXXXXXX4321',
          status: 'SUCCESS',
        },
      });
    }
  }

  // Seed Delivery Partner Profile, Docs, Sample Assignment & Incentives
  const riderUserId = userByPhone.get('9000000006');
  if (riderUserId) {
    const partner = await prisma.deliveryPartner.upsert({
      where: { userId: riderUserId },
      update: {
        kycStatus: KycStatus.APPROVED,
        isOnline: true,
        isAvailable: true,
        assignedWarehouseId: whMumId,
        currentLat: 19.0601,
        currentLng: 72.8300,
        lastLocationAt: new Date(),
      },
      create: {
        userId: riderUserId,
        partnerCode: 'DP-MUM-001',
        vehicleType: VehicleType.EV_SCOOTER,
        vehicleNumber: 'MH-02-EQ-4821',
        licenseNumber: 'MH0220210045891',
        kycStatus: KycStatus.APPROVED,
        isOnline: true,
        isAvailable: true,
        assignedWarehouseId: whMumId,
        currentLat: 19.0601,
        currentLng: 72.8300,
        lastLocationAt: new Date(),
        completedDeliveries: 1,
        totalEarnings: 45,
        upiId: 'arjun.verma@okicici',
      },
    });

    await prisma.deliveryPartnerDocument.upsert({
      where: { partnerId_docType: { partnerId: partner.id, docType: DeliveryDocType.DRIVING_LICENSE } },
      update: { status: KycStatus.APPROVED },
      create: {
        partnerId: partner.id,
        docType: DeliveryDocType.DRIVING_LICENSE,
        fileKey: 'delivery-kyc/seeded-dl.png',
        fileName: 'driving-license.png',
        mimeType: 'image/png',
        status: KycStatus.APPROVED,
      },
    });

    if (seededChildOrder) {
      const existingAssign = await prisma.deliveryAssignment.findFirst({
        where: { fulfillmentOrderId: seededChildOrder.id, partnerId: partner.id },
      });
      if (!existingAssign) {
        const assignment = await prisma.deliveryAssignment.create({
          data: {
            fulfillmentOrderId: seededChildOrder.id,
            partnerId: partner.id,
            status: DeliveryAssignmentStatus.DELIVERED,
            pickupDistanceKm: 0.4,
            deliveryDistanceKm: 1.8,
            payoutAmount: 45,
            acceptedAt: new Date(Date.now() - 25 * 60 * 60 * 1000),
            pickedUpAt: new Date(Date.now() - 24.5 * 60 * 60 * 1000),
            deliveredAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
          },
        });
        await prisma.deliveryEarning.create({
          data: {
            partnerId: partner.id,
            assignmentId: assignment.id,
            baseFee: 25,
            distanceFee: 15,
            surgeBonus: 5,
            totalAmount: 45,
            status: 'CREDITED',
          },
        });
      }
    }

    const incCount = await prisma.deliveryIncentive.count({ where: { partnerId: partner.id } });
    if (incCount === 0) {
      await prisma.deliveryIncentive.createMany({
        data: [
          {
            partnerId: partner.id,
            title: 'Weekend Sprint (10 Quick Drops)',
            milestoneTarget: 10,
            achievedCount: 1,
            bonusAmount: 250,
            periodLabel: 'THIS_WEEK',
          },
          {
            partnerId: partner.id,
            title: 'Peak Hour Champion (5 Drops 6PM-10PM)',
            milestoneTarget: 5,
            achievedCount: 1,
            bonusAmount: 150,
            periodLabel: 'TODAY',
          },
        ],
      });
    }
  }
}

async function seedSupportAndNotifications() {
  const customer = await prisma.user.findUnique({ where: { phone: '9000000008' } });
  const supportLead = await prisma.user.findUnique({ where: { phone: '9000000007' } });
  const sampleOrder = await prisma.order.findFirst({
    where: { idempotencyKey: 'seed-order-100001' },
  });

  if (customer && supportLead) {
    const existingTicket = await prisma.supportTicket.findUnique({
      where: { ticketNumber: 'TKT-2026-000001' },
    });
    if (!existingTicket) {
      const ticket = await prisma.supportTicket.create({
        data: {
          ticketNumber: 'TKT-2026-000001',
          customerId: customer.id,
          orderId: sampleOrder?.id ?? null,
          category: TicketCategory.ORDER_ISSUE,
          priority: TicketPriority.HIGH,
          status: TicketStatus.IN_PROGRESS,
          subject: 'Need GST tax invoice copy for recent mango delivery',
          description: 'Hi team, could you please share the downloadable GST tax invoice for my delivered order?',
          assignedToId: supportLead.id,
          slaDueAt: new Date(Date.now() + 3 * 60 * 60 * 1000),
          firstRespondedAt: new Date(Date.now() - 25 * 60 * 1000),
          messages: {
            create: [
              {
                senderId: customer.id,
                senderRole: TicketMessageSenderRole.CUSTOMER,
                body: 'Hi team, could you please share the downloadable GST tax invoice for my delivered order?',
                isInternalNote: false,
              },
              {
                senderId: supportLead.id,
                senderRole: TicketMessageSenderRole.SUPPORT,
                body: 'Verified delivered invoice INV-2026-000001 in Billing DB.',
                isInternalNote: true,
              },
              {
                senderId: supportLead.id,
                senderRole: TicketMessageSenderRole.SUPPORT,
                body: 'Hi Ananya! You can download your GST invoice anytime directly from My Orders -> Order Details -> Download Invoice.',
                isInternalNote: false,
              },
            ],
          },
          assignments: {
            create: {
              assignedToId: supportLead.id,
              assignedById: supportLead.id,
              notes: 'Seeded active ticket assigned to Neha Gupta',
            },
          },
        },
      });

      const notifCount = await prisma.notification.count({ where: { userId: customer.id } });
      if (notifCount === 0) {
        await prisma.notification.createMany({
          data: [
            {
              userId: customer.id,
              type: NotificationType.SUPPORT,
              title: 'Support Agent Replied on TKT-2026-000001',
              body: 'Neha Gupta replied with steps to download your GST tax invoice.',
              linkUrl: `/account/support/${ticket.id}`,
            },
            {
              userId: customer.id,
              type: NotificationType.ORDER,
              title: 'Welcome to QUICKORA Express',
              body: '10-minute dark-store delivery is active for your Bandra West address.',
              linkUrl: '/products',
            },
          ],
        });
      }
    }
  }
}

// async function main() {
//   await seedRolesAndPermissions();
//   await seedSystemSettings();
//   await seedUsersAndCatalog();
//   await seedSupportAndNotifications();
async function main() {
  console.log('STEP 1: Seeding Roles and Permissions...');
  await seedRolesAndPermissions();
  console.log('STEP 1 COMPLETED');

  console.log('STEP 2: Seeding System Settings...');
  await seedSystemSettings();
  console.log('STEP 2 COMPLETED');

  console.log('STEP 3: Seeding Users and Catalog...');
  await seedUsersAndCatalog();
  console.log('STEP 3 COMPLETED');

  console.log('STEP 4: Seeding Support and Notifications...');
  await seedSupportAndNotifications();
  console.log('STEP 4 COMPLETED');

  const [roleCount, userCount, whCount, productCount] =
    await Promise.all([
      prisma.role.count(),
      prisma.user.count(),
      prisma.warehouse.count(),
      prisma.product.count()
    ]);

  console.log(
    `Seeded QUICKORA DB: ${roleCount} roles, ${userCount} users, ${whCount} dark stores, ${productCount} products.`
  );
}
const [roleCount, userCount, whCount, productCount] = await Promise.all([
  prisma.role.count(),
  prisma.user.count(),
  prisma.warehouse.count(),
  prisma.product.count(),
]);
console.log(
  `Seeded QUICKORA DB: ${roleCount} roles, ${userCount} users, ${whCount} dark stores, ${productCount} products.`
);
// }

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
