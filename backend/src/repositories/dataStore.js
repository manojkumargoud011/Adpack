const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const Seller = require('../models/Seller');
const Product = require('../models/Product');
const SellerProductListing = require('../models/SellerProductListing');
const Campaign = require('../models/Campaign');
const AllocationRound = require('../models/AllocationRound');
const ExposureRecord = require('../models/ExposureRecord');
const MarketplaceSetting = require('../models/MarketplaceSetting');

const MODELS = {
  sellers: Seller,
  products: Product,
  listings: SellerProductListing,
  campaigns: Campaign,
  allocationRounds: AllocationRound,
  exposureRecords: ExposureRecord,
  settings: MarketplaceSetting,
};

const DEFAULT_COLLECTIONS = {
  sellers: [],
  products: [],
  listings: [],
  campaigns: [],
  allocationRounds: [],
  exposureRecords: [],
  settings: [],
  benchmarkResults: [],
};

function generateObjectIdString() {
  return crypto.randomBytes(12).toString('hex');
}

function normalizeDoc(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  if (plain._id !== undefined && plain._id !== null) {
    plain._id = String(plain._id);
  }
  for (const key of ['sellerId', 'productId', 'sellerProductListingId', 'campaignId', 'allocationRoundId', 'activeAllocationRoundId']) {
    if (plain[key] !== undefined && plain[key] !== null) {
      plain[key] = String(plain[key]);
    }
  }
  if (Array.isArray(plain.selectedCampaignIds)) {
    plain.selectedCampaignIds = plain.selectedCampaignIds.map(String);
  }
  return plain;
}

function matchesFilter(doc, filter = {}) {
  for (const [key, value] of Object.entries(filter)) {
    if (value === undefined) continue;
    if (String(doc[key] ?? '') !== String(value ?? '')) {
      return false;
    }
  }
  return true;
}

/**
 * Unified DataStore supporting both MongoDB (via Mongoose) and a local JSON
 * file fallback. Services use this store so they remain database-agnostic.
 */
class DataStore {
  constructor(options = {}) {
    this.mode = options.mode || 'json'; // 'mongodb' | 'json'
    this.jsonFilePath =
      options.jsonFilePath ||
      path.join(__dirname, '..', '..', 'data', 'runtime-db.json');
    this.memoryOnly = Boolean(options.memoryOnly);
    this.memoryState = structuredClone(DEFAULT_COLLECTIONS);

    if (this.mode === 'json' && !this.memoryOnly) {
      this._ensureJsonFile();
    }
  }

  _ensureJsonFile() {
    const dir = path.dirname(this.jsonFilePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(this.jsonFilePath)) {
      fs.writeFileSync(
        this.jsonFilePath,
        JSON.stringify(DEFAULT_COLLECTIONS, null, 2),
        'utf-8'
      );
    }
  }

  _readJsonState() {
    if (this.memoryOnly) {
      return this.memoryState;
    }
    this._ensureJsonFile();
    const raw = fs.readFileSync(this.jsonFilePath, 'utf-8');
    const parsed = JSON.parse(raw || '{}');
    return {
      ...structuredClone(DEFAULT_COLLECTIONS),
      ...parsed,
    };
  }

  _writeJsonState(state) {
    if (this.memoryOnly) {
      this.memoryState = state;
      return;
    }
    this._ensureJsonFile();
    fs.writeFileSync(this.jsonFilePath, JSON.stringify(state, null, 2), 'utf-8');
  }

  async find(collection, filter = {}) {
    if (this.mode === 'mongodb' && MODELS[collection]) {
      const docs = await MODELS[collection].find(filter).sort({ createdAt: -1, recordedAt: -1 }).lean();
      return docs.map(normalizeDoc);
    }
    const state = this._readJsonState();
    const items = (state[collection] || []).filter((doc) => matchesFilter(doc, filter));
    return items.slice().sort((a, b) => {
      const dateA = new Date(a.createdAt || a.recordedAt || 0).getTime();
      const dateB = new Date(b.createdAt || b.recordedAt || 0).getTime();
      return dateB - dateA;
    });
  }

  async findById(collection, id) {
    if (!id) return null;
    if (this.mode === 'mongodb' && MODELS[collection]) {
      try {
        const doc = await MODELS[collection].findById(id).lean();
        return normalizeDoc(doc);
      } catch {
        return null;
      }
    }
    const state = this._readJsonState();
    const found = (state[collection] || []).find((doc) => String(doc._id) === String(id));
    return found ? { ...found } : null;
  }

  async create(collection, data) {
    if (this.mode === 'mongodb' && MODELS[collection]) {
      const created = await MODELS[collection].create(data);
      return normalizeDoc(created);
    }
    const state = this._readJsonState();
    const now = new Date().toISOString();
    const doc = {
      _id: generateObjectIdString(),
      ...data,
      createdAt: data.createdAt || now,
      updatedAt: now,
    };
    state[collection] = state[collection] || [];
    state[collection].push(doc);
    this._writeJsonState(state);
    return { ...doc };
  }

  async updateById(collection, id, updates) {
    if (this.mode === 'mongodb' && MODELS[collection]) {
      const updated = await MODELS[collection]
        .findByIdAndUpdate(id, { $set: updates }, { new: true, runValidators: true })
        .lean();
      return normalizeDoc(updated);
    }
    const state = this._readJsonState();
    const list = state[collection] || [];
    const idx = list.findIndex((doc) => String(doc._id) === String(id));
    if (idx === -1) return null;

    list[idx] = {
      ...list[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this._writeJsonState(state);
    return { ...list[idx] };
  }

  async count(collection, filter = {}) {
    const items = await this.find(collection, filter);
    return items.length;
  }

  async clearAll() {
    if (this.mode === 'mongodb') {
      await Promise.all(Object.values(MODELS).map((model) => model.deleteMany({})));
      return;
    }
    this._writeJsonState(structuredClone(DEFAULT_COLLECTIONS));
  }
}

module.exports = {
  DataStore,
  generateObjectIdString,
};
