import React, { useState, useEffect } from 'react';
import { Search, Sparkles, TrendingUp, Users, MessageSquare, X, Loader2, Star, MapPin, Phone, Award } from 'lucide-react';

export default function ContractorDashboard() {
  const [contractors, setContractors] = useState([]);
  const [filteredContractors, setFilteredContractors] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedContractor, setSelectedContractor] = useState(null);
  const [insights, setInsights] = useState({});
  const [loadingInsights, setLoadingInsights] = useState({});

  useEffect(() => {
    loadContractors();
  }, []);

  useEffect(() => {
    if (searchTerm.trim() === '') {
      setFilteredContractors(contractors);
    } else {
      const filtered = contractors.filter(c =>
        c.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.location?.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredContractors(filtered);
    }
  }, [searchTerm, contractors]);

  const parseContractorData = (content) => {
    // Normalize the content by removing extra whitespace and newlines
    const normalized = content.replace(/\s+/g, ' ').trim();
    
    // Extract company name - everything before the rating or location
    let name = 'Unknown Contractor';
    const nameMatch = normalized.match(/^([^0-9]+?)(?:\d+\.\d+\(|\s+[A-Z][a-z]+,)/);
    if (nameMatch) {
      name = nameMatch[1].trim();
    } else {
      // Fallback: try to get first line if content has newlines
      const lines = content.split('\n').filter(l => l.trim());
      if (lines.length > 0) {
        name = lines[0].trim();
      }
    }
    
    // Extract rating and review count
    const ratingMatch = content.match(/(\d+\.\d+)\s*\((\d+)\)/);
    const rating = ratingMatch ? parseFloat(ratingMatch[1]) : null;
    const reviewCount = ratingMatch ? parseInt(ratingMatch[2]) : null;
    
    // Extract location and distance
    const locationMatch = content.match(/([A-Za-z\s]+),\s*([A-Z]{2})\s*-\s*(\d+\.\d+)\s*mi/);
    const city = locationMatch ? locationMatch[1].trim() : null;
    const state = locationMatch ? locationMatch[2] : null;
    const location = city && state ? `${city}, ${state}` : 'Location not specified';
    const distance = locationMatch ? parseFloat(locationMatch[3]) : null;
    
    // Extract phone number - handle both formats
    const phoneMatch = content.match(/Phone Number:\s*\((\d{3})\)\s*(\d{3})-(\d{4})/);
    const phone = phoneMatch ? `(${phoneMatch[1]}) ${phoneMatch[2]}-${phoneMatch[3]}` : null;
    
    // Extract certifications
    const certifications = [];
    if (content.includes("President's Club Award")) certifications.push("President's Club Award");
    if (content.includes("GAF Master Elite")) certifications.push("GAF Master Elite®");
    
    return {
      name,
      rating,
      reviewCount,
      location,
      distance,
      phone,
      certifications,
      rawContent: content
    };
  };

  const loadContractors = async () => {
    try {
      const response = await fetch('./contractors.json');
      if (!response.ok) throw new Error('Failed to load');
      const data = await response.json();
      
      // Remove duplicates based on name and phone
      const uniqueContractors = [];
      const seen = new Set();
      
      for (const item of data) {
        const parsed = parseContractorData(item.content);
        const key = `${parsed.name}-${parsed.phone}`;
        
        if (!seen.has(key)) {
          seen.add(key);
          uniqueContractors.push({
            ...parsed,
            content: item.content
          });
        }
      }
      
      setContractors(uniqueContractors);
      setFilteredContractors(uniqueContractors);
    } catch (error) {
      console.error('Error loading contractors:', error);
      const demoData = [
        { content: "Matute Roofing5.0(448)Wayne, NJ - 18.0 miRequest a QuotePhone Number:(862) 348-2449Certifications and AwardsView AllPresident's Club AwardGAF Master Elite®" },
        { content: "Preferred Exterior Corp5.0(50)New Hyde Park, NY - 17.0 miRequest a QuotePhone Number:(516) 846-5298Certifications and AwardsView AllPresident's Club AwardGAF Master Elite®" }
      ].map(c => ({
        ...parseContractorData(c.content),
        content: c.content
      }));
      
      setContractors(demoData);
      setFilteredContractors(demoData);
    } finally {
      setLoading(false);
    }
  };

  const generateInsights = async (contractor, index) => {
    if (insights[index]) {
      setSelectedContractor({ ...contractor, index });
      return;
    }

    setLoadingInsights(prev => ({ ...prev, [index]: true }));

    try {
      console.log(process.env.OPENAI_API_KEY)
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.REACT_APP_OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            { role: "user", content: 
              `As a B2B sales intelligence analyst for a roofing distributor, analyze this contractor and provide actionable sales insights. Return ONLY valid JSON with no preamble or markdown:

Contractor Data:
- Company: ${contractor.name}
- Rating: ${contractor.rating} stars (${contractor.reviewCount} reviews)
- Location: ${contractor.location} (${contractor.distance} miles away)
- Phone: ${contractor.phone}
- Certifications: ${contractor.certifications.join(', ')}

Consider:
- Volume potential based on review count and rating
- Geographic proximity advantage
- Certification level
- Market positioning

Format:
{
  "companyName": "extracted name",
  "keyInsights": ["insight 1", "insight 2", "insight 3"],
  "engagementStrategy": "2-3 sentence strategy for approaching this contractor",
  "talkingPoints": ["specific point 1", "specific point 2", "specific point 3"],
  "potentialValue": "HIGH/MEDIUM/LOW",
  "reasoning": "1 sentence explaining the potential value rating"
}`
            }
          ],
        })
      });

      const data = await response.json();
      const text = data.content.map(item => item.type === "text" ? item.text : "").join("\n");
      const cleanText = text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(cleanText);
      console.log(cleanText)
      
      setInsights(prev => ({ ...prev, [index]: parsed }));
      setSelectedContractor({ ...contractor, index });
    } catch (error) {
      console.error('Error generating insights:', error);
      setInsights(prev => ({ 
        ...prev, 
        [index]: { 
          error: true,
          companyName: contractor.name,
          keyInsights: ["Failed to generate insights. Please try again."]
        }
      }));
    } finally {
      setLoadingInsights(prev => ({ ...prev, [index]: false }));
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading contractors...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-gray-900">Sales Intelligence Dashboard</h1>
              <p className="text-sm text-gray-500 mt-1">AI-Powered Contractor Insights - ZIP 10013</p>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-blue-600">{filteredContractors.length}</div>
              <div className="text-xs text-gray-500">Total Leads</div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Search by company name or location..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        {filteredContractors.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500">No contractors found</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredContractors.map((contractor, index) => {
              const hasInsights = insights[index];
              const isLoading = loadingInsights[index];
              
              return (
                <div
                  key={index}
                  className="bg-white rounded-lg border border-gray-200 p-5 hover:shadow-lg transition-shadow"
                >
                  <div className="flex items-start justify-between mb-3">
                    <h3 className="font-semibold text-gray-900 text-base leading-tight flex-1 pr-2">
                      {contractor.name}
                    </h3>
                    <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full flex-shrink-0">
                      #{index + 1}
                    </span>
                  </div>
                  
                  {/* Rating */}
                  {contractor.rating && (
                    <div className="flex items-center gap-2 mb-2">
                      <div className="flex items-center gap-1">
                        <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                        <span className="text-sm font-medium text-gray-900">{contractor.rating}</span>
                      </div>
                      <span className="text-sm text-gray-500">({contractor.reviewCount} reviews)</span>
                    </div>
                  )}

                  {/* Location */}
                  {contractor.location && contractor.location !== 'Location not specified' && (
                    <div className="flex items-center gap-2 mb-2">
                      <MapPin className="w-4 h-4 text-gray-400 flex-shrink-0" />
                      <span className="text-sm text-gray-600">
                        {contractor.location}
                        {contractor.distance && <span className="text-gray-400"> • {contractor.distance} mi</span>}
                      </span>
                    </div>
                  )}

                  {/* Phone */}
                  {contractor.phone && (
                    <div className="flex items-center gap-2 mb-3">
                      <Phone className="w-4 h-4 text-gray-400 flex-shrink-0" />
                      <span className="text-sm text-gray-600">{contractor.phone}</span>
                    </div>
                  )}

                  {/* Certifications */}
                  {contractor.certifications.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-4">
                      {contractor.certifications.map((cert, i) => (
                        <span key={i} className="inline-flex items-center gap-1 text-xs bg-green-50 text-green-700 px-2 py-1 rounded">
                          <Award className="w-3 h-3" />
                          {cert === "President's Club Award" ? "President's Club" : "Master Elite"}
                        </span>
                      ))}
                    </div>
                  )}

                  <button
                    onClick={() => generateInsights(contractor, index)}
                    disabled={isLoading}
                    className="w-full mt-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm font-medium"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Generating...
                      </>
                    ) : hasInsights ? (
                      <>
                        <Sparkles className="w-4 h-4" />
                        View Insights
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        Generate Insights
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Insights Modal */}
      {selectedContractor && insights[selectedContractor.index] && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold text-gray-900">
                  {insights[selectedContractor.index].companyName}
                </h2>
                <div className="flex items-center gap-3 mt-1">
                  {selectedContractor.rating && (
                    <div className="flex items-center gap-1">
                      <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                      <span className="text-sm text-gray-600">{selectedContractor.rating} ({selectedContractor.reviewCount})</span>
                    </div>
                  )}
                  {selectedContractor.distance && (
                    <span className="text-sm text-gray-500">{selectedContractor.distance} mi away</span>
                  )}
                </div>
              </div>
              <button
                onClick={() => setSelectedContractor(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {insights[selectedContractor.index].error ? (
                <div className="text-red-600">
                  Failed to generate insights. Please try again.
                </div>
              ) : (
                <>
                  {/* Potential Value */}
                  {insights[selectedContractor.index].potentialValue && (
                    <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg p-4 border border-blue-200">
                      <div className="flex items-center gap-3">
                        <TrendingUp className="w-6 h-6 text-blue-600" />
                        <div className="flex-1">
                          <div className="text-sm text-gray-600 mb-1">Potential Value</div>
                          <div className={`text-xl font-bold ${
                            insights[selectedContractor.index].potentialValue === 'HIGH' ? 'text-green-600' :
                            insights[selectedContractor.index].potentialValue === 'MEDIUM' ? 'text-yellow-600' :
                            'text-gray-600'
                          }`}>
                            {insights[selectedContractor.index].potentialValue}
                          </div>
                        </div>
                      </div>
                      {insights[selectedContractor.index].reasoning && (
                        <p className="text-sm text-gray-700 mt-3">
                          {insights[selectedContractor.index].reasoning}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Key Insights */}
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <Sparkles className="w-5 h-5 text-purple-600" />
                      <h3 className="font-semibold text-gray-900">Key Insights</h3>
                    </div>
                    <ul className="space-y-2">
                      {insights[selectedContractor.index].keyInsights?.map((insight, i) => (
                        <li key={i} className="flex gap-3 text-sm text-gray-700 bg-purple-50 p-3 rounded-lg">
                          <span className="text-purple-600 font-bold">•</span>
                          <span>{insight}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Engagement Strategy */}
                  {insights[selectedContractor.index].engagementStrategy && (
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <Users className="w-5 h-5 text-green-600" />
                        <h3 className="font-semibold text-gray-900">Engagement Strategy</h3>
                      </div>
                      <p className="text-sm text-gray-700 leading-relaxed bg-green-50 p-4 rounded-lg">
                        {insights[selectedContractor.index].engagementStrategy}
                      </p>
                    </div>
                  )}

                  {/* Talking Points */}
                  {insights[selectedContractor.index].talkingPoints && (
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <MessageSquare className="w-5 h-5 text-orange-600" />
                        <h3 className="font-semibold text-gray-900">Talking Points</h3>
                      </div>
                      <ul className="space-y-2">
                        {insights[selectedContractor.index].talkingPoints?.map((point, i) => (
                          <li key={i} className="flex gap-3 text-sm text-gray-700 bg-orange-50 p-3 rounded-lg">
                            <span className="text-orange-600 font-bold">→</span>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Contact Information */}
                  <div className="pt-6 border-t border-gray-200">
                    <h3 className="font-semibold text-gray-900 mb-3">Contact Information</h3>
                    <div className="space-y-2 bg-gray-50 p-4 rounded-lg">
                      {selectedContractor.phone && (
                        <div className="flex items-center gap-2">
                          <Phone className="w-4 h-4 text-gray-400" />
                          <span className="text-sm text-gray-700">{selectedContractor.phone}</span>
                        </div>
                      )}
                      {selectedContractor.location && selectedContractor.location !== 'Location not specified' && (
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-gray-400" />
                          <span className="text-sm text-gray-700">{selectedContractor.location}</span>
                        </div>
                      )}
                      {selectedContractor.certifications.length > 0 && (
                        <div className="flex items-start gap-2 mt-3">
                          <Award className="w-4 h-4 text-gray-400 mt-0.5" />
                          <div className="flex flex-wrap gap-1">
                            {selectedContractor.certifications.map((cert, i) => (
                              <span key={i} className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded">
                                {cert}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}