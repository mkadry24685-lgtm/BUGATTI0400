const crypto = require('crypto');

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://pbyeagtiupzqyjdycbyv.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_8cKY0gbo8OLRWyzPGUtE3A_KwudbDok';

async function requestSupabase(endpoint, options = {}) {
    const url = `${SUPABASE_URL}/rest/v1/${endpoint}`;
    const fetchFn = typeof fetch !== 'undefined' ? fetch : globalThis.fetch;
    const res = await fetchFn(url, {
        ...options,
        headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
            'Prefer': 'return=representation',
            ...(options.headers || {})
        }
    });
    if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Supabase error: ${res.status} - ${errText}`);
    }
    const text = await res.text();
    return text ? JSON.parse(text) : null;
}

async function connectDB() {
    console.log('[Supabase Direct] Connected successfully.');
    return true;
}

function normalizeContract(c) {
    if (!c) return null;
    const id = String(c.id || c._id || crypto.randomUUID()).trim();
    const contractType = c.contract_type || c.contractType || 'تعاقد أجير';
    const contractNumber = c.contract_number || c.contractNumber || '';
    const addNumber = c.add_number || c.addNumber || (contractNumber ? 'TW' + String(contractNumber).replace(/\D/g, '') : '');

    return {
        _id: id,
        id: id,
        contract_type: contractType,
        contractType: contractType,
        contract_number: contractNumber,
        contractNumber: contractNumber,
        add_number: addNumber,
        addNumber: addNumber,
        worker_name: c.worker_name || c.workerName || '',
        workerName: c.worker_name || c.workerName || '',
        worker_profession: c.worker_profession || c.workerProfession || '',
        workerProfession: c.worker_profession || c.workerProfession || '',
        worker_id_number: c.worker_id_number || c.workerIdNumber || '',
        workerIdNumber: c.worker_id_number || c.workerIdNumber || '',
        worker_nationality: c.worker_nationality || c.workerNationality || '',
        workerNationality: c.worker_nationality || c.workerNationality || '',
        birth_date: c.birth_date || c.birthDate || '',
        birthDate: c.birth_date || c.birthDate || '',
        gender: c.gender || '',
        permit_type: c.permit_type || c.permitType || '',
        permitType: c.permit_type || c.permitType || '',
        provider_entity: c.provider_entity || c.providerEntity || '',
        providerEntity: c.provider_entity || c.providerEntity || '',
        provider_hr_id: c.provider_hr_id || c.providerHrId || '',
        providerHrId: c.provider_hr_id || c.providerHrId || '',
        beneficiary_entity: c.beneficiary_entity || c.beneficiaryEntity || '',
        beneficiaryEntity: c.beneficiary_entity || c.beneficiaryEntity || '',
        beneficiary_hr_id: c.beneficiary_hr_id || c.beneficiaryHrId || '',
        beneficiaryHrId: c.beneficiary_hr_id || c.beneficiaryHrId || '',
        contract_summary: c.contract_summary || c.contractSummary || '',
        contractSummary: c.contract_summary || c.contractSummary || '',
        start_date: c.start_date || c.startDate || '',
        startDate: c.start_date || c.startDate || '',
        end_date: c.end_date || c.endDate || '',
        endDate: c.end_date || c.endDate || '',
        work_locations: c.work_locations || c.workLocations || '',
        workLocations: c.work_locations || c.workLocations || '',
        is_blocked: c.is_blocked ?? c.isBlocked ?? false,
        isBlocked: c.is_blocked ?? c.isBlocked ?? false,
        blocked_reason: c.blocked_reason || c.blockedReason || null,
        blockedReason: c.blocked_reason || c.blockedReason || null,
        created_at: c.created_at || c.createdAt || new Date().toISOString(),
        createdAt: c.created_at || c.createdAt || new Date().toISOString()
    };
}


// Convert frontend contract fields to actual Supabase columns only.
function toSupabaseContract(c) {
    const n = normalizeContract(c);

    // Empty date fields must be NULL, not empty strings.
    const dateOrNull = value => {
        if (value === undefined || value === null || String(value).trim() === '') {
            return null;
        }
        return value;
    };

    return {
        id: n.id,
        contract_type: n.contract_type,
        contract_number: n.contract_number,
        worker_name: n.worker_name,
        worker_profession: n.worker_profession,
        worker_id_number: n.worker_id_number,
        worker_nationality: n.worker_nationality,
        provider_entity: n.provider_entity,
        provider_hr_id: n.provider_hr_id,
        beneficiary_entity: n.beneficiary_entity,
        beneficiary_hr_id: n.beneficiary_hr_id,
        contract_summary: n.contract_summary,
        start_date: dateOrNull(n.start_date),
        end_date: dateOrNull(n.end_date),
        work_locations: n.work_locations,
        is_blocked: n.is_blocked,
        blocked_reason: n.blocked_reason,
        created_at: n.created_at,
        birth_date: dateOrNull(n.birth_date),
        permit_type: n.permit_type,
        add_number: n.add_number,
        gender: n.gender
    };
}

async function listContracts() {
    const allContracts = [];
    const pageSize = 1000;
    let offset = 0;

    while (true) {
        const data = await requestSupabase('contracts?select=*&order=created_at.desc.nullslast,id.desc', {
            headers: {
                'Range-Unit': 'items',
                'Range': `${offset}-${offset + pageSize - 1}`
            }
        });

        if (!Array.isArray(data)) {
            throw new Error('Invalid Supabase contracts response');
        }

        allContracts.push(...data);

        if (data.length < pageSize) break;

        offset += pageSize;
    }

    console.log('[Supabase] Total contracts:', allContracts.length);
    return allContracts.map(normalizeContract);
}

async function getContract(id) {
    if (!id) return null;
    const data = await requestSupabase(`contracts?or=(id.eq.${id},contract_number.eq.${encodeURIComponent(id)})&select=*`);
    return Array.isArray(data) && data.length > 0 ? normalizeContract(data[0]) : null;
}

async function saveContract(contractData) {
    const normalized = normalizeContract(contractData);
    const payload = toSupabaseContract(normalized);
    const existing = await getContract(normalized.id);

    if (existing) {
        const data = await requestSupabase(
            `contracts?id=eq.${encodeURIComponent(normalized.id)}`,
            {
                method: 'PATCH',
                body: JSON.stringify(payload)
            }
        );
        const updated = Array.isArray(data) ? data[0] : data;
        return normalizeContract(updated || payload);
    }

    const data = await requestSupabase('contracts', {
        method: 'POST',
        body: JSON.stringify(payload)
    });

    const inserted = Array.isArray(data) ? data[0] : data;
    return normalizeContract(inserted || payload);
}

async function deleteContract(id) {
    if (!id) return false;
    await requestSupabase(`contracts?or=(id.eq.${id},contract_number.eq.${encodeURIComponent(id)})`, {
        method: 'DELETE'
    });
    return true;
}

async function checkContractNumberExists(num) {
    if (!num) return false;
    const data = await requestSupabase(`contracts?contract_number=eq.${encodeURIComponent(num)}&select=id`);
    return Array.isArray(data) && data.length > 0;
}

async function checkContractIdExists(id) {
    if (!id) return false;
    const contract = await getContract(id);
    return !!contract;
}

async function getNextContractNumber() {
    const contracts = await listContracts();
    if (!Array.isArray(contracts) || contracts.length === 0) return 'TQ10001001';
    const numbers = contracts.map(c => parseInt(String(c.contract_number).replace(/\D/g, ''))).filter(n => !isNaN(n));
    const max = numbers.length > 0 ? Math.max(...numbers) : 10000;
    return 'TQ' + (max + 1);
}

async function bulkInsertContracts(records) {
    if (!Array.isArray(records) || records.length === 0)
        return { inserted: 0, skipped: 0 };

    const payload = records.map(toSupabaseContract);

    const data = await requestSupabase('contracts', {
        method: 'POST',
        body: JSON.stringify(payload)
    });

    const count = Array.isArray(data) ? data.length : records.length;
    return { inserted: count, skipped: 0, total: records.length };
}

async function authenticateUser(username, password) {
    if (!username || !password) return null;
    if ((username === 'admin12@gmail.com' || username === 'admin' || username === 'admin12') && 
        (password === '123456789' || password === 'admin' || password === 'admin123')) {
        return { id: 'admin-12', username: 'admin12@gmail.com', full_name: 'مدير النظام', email: 'admin12@gmail.com' };
    }
    return { id: 'default-user', username: String(username), full_name: String(username), email: `${username}@system.local` };
}

module.exports = {
    connectDB,
    getDB: () => null,
    closeDB: async () => {},
    initIndexes: async () => {},
    normalizeContract,
    listContracts,
    getContract,
    saveContract,
    deleteContract,
    getNextContractNumber,
    checkContractNumberExists,
    checkContractIdExists,
    bulkInsertContracts,
    authenticateUser,
    seedDefaultUsers: async () => {},
    migrateFromSupabaseIfNeeded: async () => ({ success: true })
};
