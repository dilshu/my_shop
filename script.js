// --- 1. CONFIGURATION (ക്രമീകരണങ്ങൾ) ---
const CONFIG = {
    whatsappNumber: "971551618462", // നിങ്ങളുടെ WhatsApp നമ്പർ
    dataFile: "products.tsv",        // ഡാറ്റ ഫയലിന്റെ പേര്
    currency: "AED"                  // കറൻസി
};

// Global Variables
let allProducts = []; // ഇതിൽ ഇപ്പോൾ ഗ്രൂപ്പ് ചെയ്ത ഉൽപ്പന്നങ്ങൾ വരും
let cart = JSON.parse(localStorage.getItem('myCart')) || [];
let currentCategory = 'All';
let currentSelectedVariant = null; // ഇപ്പോൾ തിരഞ്ഞെടുത്ത കളർ ഓർത്തുവെക്കാൻ

// --- 2. DATA LOADING & GROUPING (ഡാറ്റ ലോഡിംഗ്) ---

document.addEventListener('DOMContentLoaded', () => {
    loadData();
    // Search Listener
    const searchInput = document.getElementById('searchInput');
    const mobileSearch = document.getElementById('mobileSearchInput');
    if(searchInput) searchInput.addEventListener('input', applyFilters);
    if(mobileSearch) mobileSearch.addEventListener('input', applyFilters);
});

async function loadData() {
    try {
        const response = await fetch(CONFIG.dataFile);
        if (!response.ok) throw new Error("Could not find products.tsv file");
        
        const text = await response.text();
        
        // പുതിയ ഫംഗ്ഷൻ ഉപയോഗിച്ച് ഡാറ്റ ഗ്രൂപ്പ് ചെയ്യുന്നു
        allProducts = parseAndGroupTSV(text);
        
        if(allProducts.length === 0) throw new Error("No products found in file");

        initApp();
        document.getElementById('loading').style.display = 'none';

    } catch (error) {
        console.error(error);
        document.getElementById('loading').innerHTML = `
            <div class="text-center p-4 text-red-500 font-bold">
                Error: ${error.message}
            </div>`;
    }
}

// **പ്രധാന മാറ്റം ഇവിടെയാണ്**: ഒരേ പേരുള്ളവയെ ഒന്നിപ്പിക്കുന്നു
function parseAndGroupTSV(tsvText) {
    const lines = tsvText.trim().split('\n');
    const headers = lines[0].split('\t').map(h => h.trim());
    
    const productsMap = {}; // ഉൽപ്പന്നങ്ങളെ പേര് വെച്ച് അടുക്കിവെക്കാൻ

    for (let i = 1; i < lines.length; i++) {
        const currentLine = lines[i].split('\t');
        if (currentLine.length < 2) continue;

        let obj = {};
        headers.forEach((header, index) => {
            let value = currentLine[index] ? currentLine[index].trim() : "";
            // നമ്പറുകൾ മാറ്റുന്നു
            if (header === "Price" || header === "Discounted Price" || header === "Stock") {
                value = parseFloat(value.replace(/[^0-9.]/g, '')) || 0;
            }
            obj[header] = value;
        });

        if (obj.Name) {
            // പേര് വെച്ച് ഗ്രൂപ്പ് ചെയ്യുന്നു
            // ശ്രദ്ധിക്കുക: ഷീറ്റിലെ ആദ്യത്തെ വരിയിലെ പേരായിരിക്കും ഇവിടെ എടുക്കുക
            const productName = obj.Name; 
            
            // കളർ വേരിയന്റ് വിവരങ്ങൾ
            const variantInfo = {
                color: obj.Color || 'Default',
                image: obj.Thumbnail,
                stock: obj.Stock
            };

            if (!productsMap[productName]) {
                // ഇത് പുതിയ ഉൽപ്പന്നമാണെങ്കിൽ ലിസ്റ്റിൽ ചേർക്കുക
                productsMap[productName] = {
                    ...obj,
                    id: i, // ഓരോ ഉൽപ്പന്നത്തിനും ഒരു ID
                    variants: [variantInfo], // വേരിയന്റുകൾ ഇവിടെ ലിസ്റ്റ് ചെയ്യും
                    variantCount: 1
                };
            } else {
                // നേരത്തെ ഉള്ള ഉൽപ്പന്നമാണെങ്കിൽ, പുതിയ കളർ അതിലേക്ക് ചേർക്കുക
                productsMap[productName].variants.push(variantInfo);
                productsMap[productName].variantCount++;
            }
        }
    }
    return Object.values(productsMap);
}

// --- 3. RENDERING UI ---

function initApp() {
    renderCategories();
    renderProducts(allProducts);
    renderFeatured();
    updateCartCount();
}

function renderCategories() {
    const categories = ['All', ...new Set(allProducts.map(p => p.Category).filter(Boolean))];
    const container = document.getElementById('categoryContainer');
    if(!container) return;

    container.innerHTML = categories.map(cat => `
        <button onclick="filterCategory('${cat}')" 
            class="px-5 py-2 rounded-full mr-2 text-sm font-semibold transition whitespace-nowrap cat-btn
            ${cat === 'All' ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}">
            ${cat}
        </button>
    `).join('');
}

function renderProducts(products) {
    const container = document.getElementById('productGrid');
    if(products.length === 0) {
        container.innerHTML = `<div class="col-span-full text-center py-10 text-gray-400">No products found</div>`;
        return;
    }

    container.innerHTML = products.map(product => {
        const price = product.Price || 0;
        const discPrice = product['Discounted Price'] || price;
        const discount = price > discPrice ? Math.round(((price - discPrice) / price) * 100) : 0;
        
        // ആകെ സ്റ്റോക്ക് കണക്കാക്കുന്നു
        const totalStock = product.variants.reduce((sum, v) => sum + v.stock, 0);
        const isOutOfStock = totalStock <= 0;

        return `
        <div class="bg-white rounded-xl overflow-hidden product-card relative group cursor-pointer h-full flex flex-col" onclick="openProductModal(${product.id})">
            
            <div class="absolute top-2 left-2 z-10 flex flex-col gap-1">
                ${discount > 0 ? `<span class="bg-red-500 text-white text-xs px-2 py-1 rounded font-bold">-${discount}%</span>` : ''}
                ${product.variantCount > 1 ? `<span class="bg-blue-500 text-white text-xs px-2 py-1 rounded font-bold">${product.variantCount} Colors</span>` : ''}
            </div>

            <div class="aspect-[4/5] bg-gray-100 overflow-hidden relative">
                <img src="${product.Thumbnail || 'https://via.placeholder.com/300'}" 
                     class="w-full h-full object-cover transition duration-500 group-hover:scale-105 ${isOutOfStock ? 'opacity-50 grayscale' : ''}"
                     loading="lazy">
                ${isOutOfStock ? `<div class="absolute inset-0 flex items-center justify-center bg-black/10 font-bold text-gray-600 bg-white/80 rotate-12 border-y-2 border-gray-400">SOLD OUT</div>` : ''}
            </div>

            <div class="p-3 flex flex-col flex-1">
                <div class="text-xs text-gray-500 mb-1">${product.Brand || product.Category}</div>
                <h3 class="font-bold text-gray-800 text-sm line-clamp-2 mb-2 flex-1">${product.Name}</h3>
                
                <div class="flex items-center gap-2 mt-auto">
                    <span class="font-bold text-green-700 text-lg">${CONFIG.currency} ${discPrice}</span>
                    ${discount > 0 ? `<span class="text-xs text-gray-400 line-through">${CONFIG.currency} ${price}</span>` : ''}
                </div>
            </div>
        </div>`;
    }).join('');
}

// --- 4. MODAL & VARIANT SELECTION (പ്രധാനപ്പെട്ട മാറ്റങ്ങൾ) ---

function openProductModal(id) {
    const product = allProducts.find(p => p.id === id);
    if (!product) return;

    // Default ആയി ആദ്യത്തെ കളർ സെലക്ട് ചെയ്യുന്നു
    currentSelectedVariant = product.variants[0];

    // വിവരങ്ങൾ അപ്ഡേറ്റ് ചെയ്യുന്നു
    document.getElementById('modalTitle').innerText = product.Name;
    document.getElementById('modalBrand').innerText = product.Brand || product.Category;
    document.getElementById('modalDesc').innerText = product.Description || "No description available.";
    
    // വില
    const price = product.Price || 0;
    const discPrice = product['Discounted Price'] || price;
    document.getElementById('modalPrice').innerText = `${CONFIG.currency} ${discPrice}`;
    
    // പഴയ വില കാണിക്കണോ എന്ന് തീരുമാനിക്കുന്നു
    const oldPriceEl = document.getElementById('modalOldPrice');
    const discEl = document.getElementById('modalDiscount');
    if(price > discPrice) {
        oldPriceEl.innerText = `${CONFIG.currency} ${price}`;
        oldPriceEl.classList.remove('hidden');
        discEl.innerText = `${Math.round(((price-discPrice)/price)*100)}% OFF`;
        discEl.classList.remove('hidden');
    } else {
        oldPriceEl.classList.add('hidden');
        discEl.classList.add('hidden');
    }

    // ചിത്രം സെറ്റ് ചെയ്യുന്നു
    document.getElementById('modalImg').src = currentSelectedVariant.image || product.Thumbnail;

    // **കളർ ബട്ടണുകൾ ഉണ്ടാക്കുന്നു**
    const variantSection = document.getElementById('variantSection');
    const variantContainer = document.getElementById('variantContainer');
    
    // HTML-ൽ variantSection എന്ന div ഉണ്ടെന്ന് ഉറപ്പാക്കണം
    if (variantSection && variantContainer) {
        if (product.variants.length > 1) {
            variantSection.classList.remove('hidden');
            variantContainer.innerHTML = product.variants.map((v, index) => `
                <button onclick="selectVariant(${id}, ${index})" 
                    class="color-btn px-3 py-1 bg-gray-100 border rounded text-sm hover:bg-gray-200 transition ${index === 0 ? 'border-green-600 bg-green-50 text-green-700 font-bold' : 'border-transparent'}">
                    ${v.color}
                </button>
            `).join('');
            
            const colorNameEl = document.getElementById('selectedColorName');
            if(colorNameEl) colorNameEl.innerText = `Selected: ${currentSelectedVariant.color}`;
        } else {
            variantSection.classList.add('hidden');
        }
    }

    // Add to Cart ബട്ടൺ അപ്ഡേറ്റ് ചെയ്യുന്നു
    updateAddToCartButton(currentSelectedVariant);

    document.getElementById('productModal').classList.remove('hidden');
}

// കളർ മാറ്റുമ്പോൾ പ്രവർത്തിക്കുന്ന ഫംഗ്ഷൻ (Global Scope-ലേക്ക് നൽകുന്നു)
window.selectVariant = function(productId, variantIndex) {
    const product = allProducts.find(p => p.id === productId);
    const variant = product.variants[variantIndex];
    currentSelectedVariant = variant; 

    // ചിത്രം മാറ്റുന്നു
    if(variant.image) {
        document.getElementById('modalImg').src = variant.image;
    }

    // ടെക്സ്റ്റ് മാറ്റുന്നു
    const colorNameEl = document.getElementById('selectedColorName');
    if(colorNameEl) colorNameEl.innerText = `Selected: ${variant.color}`;

    // ബട്ടണുകളുടെ സ്റ്റൈൽ മാറ്റുന്നു
    const buttons = document.querySelectorAll('.color-btn');
    buttons.forEach((btn, idx) => {
        if(idx === variantIndex) {
            btn.className = "color-btn px-3 py-1 bg-green-50 border border-green-600 rounded text-sm text-green-700 font-bold transition";
        } else {
            btn.className = "color-btn px-3 py-1 bg-gray-100 border border-transparent rounded text-sm hover:bg-gray-200 transition";
        }
    });

    updateAddToCartButton(variant);
};

function updateAddToCartButton(variant) {
    const btn = document.getElementById('modalAddToCart');
    if (variant.stock <= 0) {
        btn.innerText = "Out of Stock";
        btn.disabled = true;
        btn.classList.add('bg-gray-300', 'cursor-not-allowed');
        btn.classList.remove('bg-green-600', 'hover:bg-green-700');
        btn.onclick = null;
    } else {
        btn.innerText = "Add to Cart";
        btn.disabled = false;
        btn.classList.remove('bg-gray-300', 'cursor-not-allowed');
        btn.classList.add('bg-green-600', 'hover:bg-green-700');
        
        // ബട്ടൺ ക്ലിക്ക് ചെയ്യുമ്പോൾ ഇപ്പോഴത്തെ വേരിയന്റ് ആഡ് ചെയ്യുന്നു
        btn.onclick = () => {
            addToCartWithVariant(variant);
            closeModal();
        };
    }
}

function closeModal() {
    document.getElementById('productModal').classList.add('hidden');
}

// --- 5. CART LOGIC (കാർട്ട്) ---

function addToCartWithVariant(variant) {
    // ഉൽപ്പന്നത്തിന്റെ പേര് മോഡലിൽ നിന്ന് എടുക്കുന്നു
    const title = document.getElementById('modalTitle').innerText;
    // വില ടെക്സ്റ്റിൽ നിന്ന് നമ്പറാക്കുന്നു
    const priceText = document.getElementById('modalPrice').innerText;
    const price = parseFloat(priceText.replace(/[^0-9.]/g, ''));
    
    // കാർട്ടിൽ ഒരേ ഉൽപ്പന്നത്തിന്റെ പല കളർ വരാൻ വേണ്ടി Unique ID ഉണ്ടാക്കുന്നു
    const uniqueId = title + '-' + variant.color;

    const existingItem = cart.find(item => item.uniqueId === uniqueId);

    if (existingItem) {
        existingItem.qty++;
    } else {
        cart.push({
            uniqueId: uniqueId, // New ID
            Name: title,
            Price: price, 
            Color: variant.color,
            Thumbnail: variant.image,
            qty: 1
        });
    }
    saveCart();
    
    // ഫീഡ്ബാക്ക് കാണിക്കുന്നു
    const btn = document.getElementById('modalAddToCart');
    const original = btn.innerText;
    btn.innerText = "Added ✔";
    setTimeout(() => btn.innerText = original, 1000);
}

function saveCart() {
    localStorage.setItem('myCart', JSON.stringify(cart));
    updateCartCount();
}

function updateCartCount() {
    const count = cart.reduce((sum, i) => sum + i.qty, 0);
    const badge = document.getElementById('cartCount');
    if(count > 0) {
        badge.innerText = count;
        badge.classList.remove('hidden');
    } else {
        badge.classList.add('hidden');
    }
}

function renderCart() {
    const container = document.getElementById('cartItemsContainer');
    if(cart.length === 0) {
        container.innerHTML = `<div class="text-center py-10 text-gray-400">Cart is empty</div>`;
        document.getElementById('cartTotal').innerText = `${CONFIG.currency} 0`;
        return;
    }

    let total = 0;
    container.innerHTML = cart.map(item => {
        const sub = item.Price * item.qty;
        total += sub;
        
        return `
        <div class="flex gap-3 bg-gray-50 p-2 rounded-lg">
            <img src="${item.Thumbnail}" class="w-16 h-16 object-cover rounded bg-white">
            <div class="flex-1">
                <div class="flex justify-between">
                    <h4 class="font-bold text-sm line-clamp-1">${item.Name}</h4>
                    <button onclick="removeFromCart('${item.uniqueId}')" class="text-gray-400 hover:text-red-500"><i class="fas fa-trash"></i></button>
                </div>
                <div class="text-xs text-green-600 font-bold mb-1">Color: ${item.Color}</div>
                <div class="flex justify-between items-center mt-1">
                    <span class="font-bold text-gray-700">${CONFIG.currency} ${item.Price}</span>
                    <div class="flex items-center bg-white border rounded h-7">
                        <button onclick="updateQty('${item.uniqueId}', -1)" class="px-2 text-gray-500 hover:bg-gray-100">-</button>
                        <span class="px-2 text-xs font-bold w-6 text-center">${item.qty}</span>
                        <button onclick="updateQty('${item.uniqueId}', 1)" class="px-2 text-gray-500 hover:bg-gray-100">+</button>
                    </div>
                </div>
            </div>
        </div>`;
    }).join('');
    
    document.getElementById('cartTotal').innerText = `${CONFIG.currency} ${total}`;
}

function updateQty(uniqueId, change) {
    const item = cart.find(i => i.uniqueId === uniqueId);
    if(item) {
        item.qty += change;
        if(item.qty <= 0) removeFromCart(uniqueId);
        else saveCart();
        renderCart();
    }
}

function removeFromCart(uniqueId) {
    cart = cart.filter(i => i.uniqueId !== uniqueId);
    saveCart();
    renderCart();
}

function toggleCart() {
    const modal = document.getElementById('cartModal');
    if(modal.classList.contains('hidden')) {
        renderCart();
        modal.classList.remove('hidden');
    } else {
        modal.classList.add('hidden');
    }
}

function checkoutWhatsApp() {
    if(cart.length === 0) return;

    let text = `*New Order Request* 🛍️\n----------------------\n`;
    let total = 0;
    
    cart.forEach((item, i) => {
        const sub = item.Price * item.qty;
        total += sub;
        text += `${i+1}. ${item.Name} (${item.Color})\n   ${item.qty} x ${item.Price} = ${sub}\n`;
    });
    
    text += `----------------------\n*Grand Total: ${CONFIG.currency} ${total}*\n----------------------\nPlease confirm my order.`;
    
    window.open(`https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(text)}`, '_blank');
}

// Filter Logic
function filterCategory(cat) {
    currentCategory = cat;
    document.querySelectorAll('.cat-btn').forEach(btn => {
        if(btn.innerText.trim() === cat) {
            btn.classList.remove('bg-gray-100', 'text-gray-600');
            btn.classList.add('bg-green-600', 'text-white');
        } else {
            btn.classList.add('bg-gray-100', 'text-gray-600');
            btn.classList.remove('bg-green-600', 'text-white');
        }
    });
    applyFilters();
}

function applyFilters() {
    const searchVal = document.getElementById('searchInput').value || document.getElementById('mobileSearchInput').value;
    const search = searchVal.toLowerCase();
    
    let filtered = allProducts;
    
    if(currentCategory !== 'All') {
        filtered = filtered.filter(p => p.Category === currentCategory);
    }
    
    if(search) {
        filtered = filtered.filter(p => 
            p.Name.toLowerCase().includes(search) || 
            (p.Brand && p.Brand.toLowerCase().includes(search))
        );
    }
    
    renderProducts(filtered);
    const title = document.getElementById('mainTitle');
    if(title) title.innerText = search ? `Search Results` : (currentCategory === 'All' ? 'All Products' : currentCategory);
}

function renderFeatured() {
    // Featured Logic can be added here if needed
}