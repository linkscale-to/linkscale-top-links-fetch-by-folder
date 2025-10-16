require('dotenv').config();
const fs = require('fs');
const path = require('path');

const API_KEY = process.env.LINKDM_API_KEY;
const FOLDER_ID = process.env.FOLDER_ID;
const API_BASE_URL = process.env.API_BASE_URL || 'https://dashboard.linkscale.to/api/v1';
const TIMEZONE = 'Europe/Paris';
const SAVE_JSON = true; // Set to false to skip JSON file generation

// Display stats for a single folder
const displayFolderStats = (data) => {
  console.log('📁 FOLDER STATS');
  console.log('='.repeat(50));
  
  if (data.project) {
    console.log(`Project: ${data.project.project_name || 'N/A'}`);
  }
  
  console.log('');
  console.log('📈 SUMMARY');
  console.log('='.repeat(50));
  
  const stats = data.stats || {};
  const summary = stats.summary || {};
  
  console.log(`Total Clicks: ${summary.totalClicks || 0}`);
  console.log(`Total Views: ${summary.totalViews || 0}`);
  console.log(`Unique Visitors: ${summary.uniqueVisitors || 0}`);
  console.log('');
  
  // Display top links
  if (stats.trafficByLinks && stats.trafficByLinks.length > 0) {
    console.log('🔗 TOP LINKS (Last 24 Hours)');
    console.log('='.repeat(50));
    
    // Aggregate traffic by link_id (since trafficByLinks is grouped by date+u+domain+link_id)
    const linkAggregation = {};
    stats.trafficByLinks.forEach(item => {
      const linkId = item.id;
      if (!linkAggregation[linkId]) {
        linkAggregation[linkId] = {
          link_id: linkId,
          u: item.u,
          host: item.host,
          note: item.note,
          clicks: 0,
          bots: 0
        };
      }
      linkAggregation[linkId].clicks += (item.clicks || 0);
      linkAggregation[linkId].bots += (item.bots || 0);
    });
    
    // Convert to array and sort by clicks
    const sortedLinks = Object.values(linkAggregation)
      .sort((a, b) => b.clicks - a.clicks);
    
    sortedLinks.slice(0, 20).forEach((link, index) => {
      console.log(`\n${index + 1}. ${link.note || link.u || 'Unnamed Link'}`);
      console.log(`   Link ID: ${link.link_id}`);
      console.log(`   URL slug: ${link.u}`);
      console.log(`   Clicks: ${link.clicks || 0}`);
      console.log(`   Bots: ${link.bots || 0}`);
      console.log(`   Total Traffic: ${link.clicks + link.bots}`);
    });
    
    console.log('\n' + '='.repeat(50));
    console.log(`✅ Total unique links: ${sortedLinks.length}`);
    console.log(`📊 Total traffic rows: ${stats.trafficByLinks.length}`);
  } else {
    console.log('⚠️  No traffic data found for the last 24 hours');
  }
};

const getTopLinks24h = async () => {
  try {
    // Calculate date range for last 24 hours
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    
    const from = yesterday.toISOString();
    const to = now.toISOString();
    
    console.log(`📊 Fetching top links for the last 24 hours...`);
    console.log(`📁 Folder ID: ${FOLDER_ID}`);
    console.log(`📅 From: ${from}`);
    console.log(`📅 To: ${to}`);
    console.log(`🌍 Timezone: ${TIMEZONE}`);
    
    // Build API URL
    const url = new URL(`${API_BASE_URL}/folders/${FOLDER_ID}/stats`);
    url.searchParams.append('from', from);
    url.searchParams.append('to', to);
    url.searchParams.append('timezone', TIMEZONE);
    
    console.log(`🔗 URL: ${url.toString()}\n`);
    
    // Make API request
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json'
      }
    });
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`API Error (${response.status}): ${errorData.message || response.statusText}`);
    }
    
    const data = await response.json();
    
    // Save full response to JSON file if enabled
    if (SAVE_JSON) {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const outputPath = path.join(__dirname, `folder_stats_${FOLDER_ID}_${timestamp}.json`);
      fs.writeFileSync(outputPath, JSON.stringify(data, null, 2));
      console.log(`💾 Full response saved to: ${outputPath}\n`);
    }
    
    // Display results
    displayFolderStats(data);
    
    // Display detailed analysis
    displayDataAnalysis(data);
    
  } catch (error) {
    console.error('❌ Error fetching top links:', error.message);
    process.exit(1);
  }
};

const displayDataAnalysis = (data) => {
  console.log('\n\n📊 DETAILED DATA ANALYSIS');
  console.log('='.repeat(70));
  
  const stats = data.stats || {};
  
  // Summary
  if (stats.summary) {
    console.log('\n📌 Summary:');
    console.log(`   - Total Count: ${stats.summary.totalCount || 0}`);
    console.log(`   - User Count (non-bot): ${stats.summary.userCount || 0}`);
    console.log(`   - Bot Count: ${stats.summary.botCount || 0}`);
  }
  
  // Daily Traffic
  if (stats.dailyTraffic && stats.dailyTraffic.length > 0) {
    console.log(`\n📌 Daily Traffic: ${stats.dailyTraffic.length} days`);
    console.log('   Sample:');
    console.log(`   ${JSON.stringify(stats.dailyTraffic[0], null, 2)}`);
  }
  
  // Countries
  if (stats.trafficByCountries && stats.trafficByCountries.length > 0) {
    console.log(`\n📌 Traffic by Countries: ${stats.trafficByCountries.length} days`);
    const uniqueCountries = new Set();
    let totalCountryVisits = 0;
    stats.trafficByCountries.forEach(day => {
      day.countries.forEach(c => {
        uniqueCountries.add(c.country);
        totalCountryVisits += c.visits || 0;
      });
    });
    console.log(`   - Unique countries: ${uniqueCountries.size}`);
    console.log(`   - Countries: ${Array.from(uniqueCountries).join(', ')}`);
    console.log(`   - Total visits: ${totalCountryVisits}`);
    
    console.log('\n   Sample day:');
    console.log(`   ${JSON.stringify(stats.trafficByCountries[0], null, 2)}`);
  }
  
  // Referrers
  if (stats.topReferrers && stats.topReferrers.length > 0) {
    console.log(`\n📌 Top Referrers: ${stats.topReferrers.length} referrers`);
    stats.topReferrers.forEach(ref => {
      console.log(`   - ${ref.referrer}: ${ref.count} visits`);
    });
  }
  
  // Social Traffic
  if (stats.socialTraffic && stats.socialTraffic.length > 0) {
    console.log(`\n📌 Social Traffic: ${stats.socialTraffic.length} platforms`);
    stats.socialTraffic.forEach(social => {
      console.log(`   - ${social.platform}: ${social.count} visits`);
    });
  }
  
  // Traffic by Links detailed structure
  if (stats.trafficByLinks && stats.trafficByLinks.length > 0) {
    console.log(`\n📌 Traffic by Links Structure:`);
    console.log(`   - Total entries: ${stats.trafficByLinks.length}`);
    console.log(`   - Entry structure: grouped by (date + u + host + link_id)`);
    console.log(`   - Fields available: ${Object.keys(stats.trafficByLinks[0]).join(', ')}`);
    
    console.log('\n   Sample entry:');
    console.log(`   ${JSON.stringify(stats.trafficByLinks[0], null, 2)}`);
    
    // Check for countries in traffic
    const entryWithCountries = stats.trafficByLinks.find(item => item.countries && item.countries.length > 0);
    if (entryWithCountries) {
      console.log('\n   Countries data available per link entry:');
      console.log(`   ${JSON.stringify(entryWithCountries.countries, null, 2)}`);
    }
  }
  
  // URLs data
  if (stats.trafficByUrls && stats.trafficByUrls.length > 0) {
    console.log(`\n📌 Traffic by URLs: ${stats.trafficByUrls.length} entries`);
    console.log('   Sample:');
    console.log(`   ${JSON.stringify(stats.trafficByUrls[0], null, 2)}`);
  }
  
  // Regions
  if (stats.topRegions && stats.topRegions.length > 0) {
    console.log(`\n📌 Top Regions: ${stats.topRegions.length} regions`);
    stats.topRegions.slice(0, 5).forEach(region => {
      console.log(`   - ${region.region}: ${region.visits} visits`);
    });
  }
  
  console.log('\n' + '='.repeat(70));
  console.log('\n✅ Full data structure available in the JSON file');
  console.log('✅ User can filter by: country, bot/non-bot, date, link, URL, referrer, platform, region');
};

// Run the script
getTopLinks24h();
