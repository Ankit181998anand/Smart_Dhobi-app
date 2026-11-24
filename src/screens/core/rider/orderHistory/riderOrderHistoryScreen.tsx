import React, { useEffect, useState, useCallback } from 'react';
import {
    SafeAreaView,
    FlatList,
    Text,
    TouchableOpacity,
    View,
    ActivityIndicator,
    Platform,
    TextInput,
    RefreshControl,
    
} from 'react-native';
import styles from './styles';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header from '../../../../components/Header';
import COLORS, { FONT_FAMILY_SEMIBOLD } from '../../../../utils/constant';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../../assets/Svg/svgIcon';
import { riderService } from '../../../../services/riderService';
import { Order } from '../../../../types';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../../navigations/types';
import moment from 'moment';
import { getOrderTotalAmount, enrichOrdersListWithPrices } from '../../../../utils/priceHelper';
import { getOrderStatusColor } from '../../../../utils/statusColors';

type RiderOrderHistoryScreenProps = NativeStackScreenProps<RootStackParamList, 'RiderOrderHistory'>;

const STATUS_FILTERS = [
  { id: 'all', label: 'All Status' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];

const RiderOrderHistoryScreen: React.FC<RiderOrderHistoryScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState<Order[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const fetchHistory = useCallback(async (pageNum = 1, isRefresh = false) => {
    try {
      if (pageNum === 1) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      const params = {
        page: pageNum,
        limit: 10,
        status: statusFilter,
        search: searchQuery.trim(),
      };

      const res = await riderService.getOrderHistory(params);
      const list = res.data || [];
      const enrichedList = await enrichOrdersListWithPrices(list, 'rider');

      if (pageNum === 1 || isRefresh) {
        setOrders(enrichedList);
      } else {
        setOrders(prev => [...prev, ...enrichedList]);
      }

      setTotalCount(res.total || list.length);
      setHasMore(pageNum < (res.pages || 1));
      setPage(pageNum);
    } catch (err) {
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [searchQuery, statusFilter]);

  useEffect(() => {
    fetchHistory(1, true);
  }, [fetchHistory]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchHistory(1, true);
  }, [fetchHistory]);

  const handleLoadMore = useCallback(() => {
    if (!loading && !loadingMore && hasMore) {
      fetchHistory(page + 1);
    }
  }, [loading, loadingMore, hasMore, fetchHistory, page]);

  const renderOrderItem = useCallback(({ item }: { item: Order }) => {
    const customer = typeof item.userId === 'object' ? item.userId : null;
    const provider = typeof item.providerId === 'object' ? item.providerId : null;

    const formattedDate = item.createdAt ? moment(item.createdAt).format('DD/MM/YYYY · hh:mm A') : 'N/A';

    const statusColor = getOrderStatusColor(item.status);

    return (
      <TouchableOpacity
        style={styles.orderCard}
        activeOpacity={0.7}
        onPress={() => navigation.navigate('OrderDetails', { orderId: item._id, initialOrder: item })}
      >
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.orderCode}>{item.orderId || `#${item._id?.slice(-8).toUpperCase()}`}</Text>
            <Text style={styles.orderDate}>{formattedDate}</Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              { backgroundColor: statusColor.background, borderColor: statusColor.border || statusColor.background, borderWidth: 1 },
            ]}
          >
            <Text
              style={[
                styles.statusText,
                { color: statusColor.text },
              ]}
            >
              {(item.status || 'PENDING').toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.partiesRow}>
          <View style={styles.partyBox}>
            <Text style={styles.partyLabel}>Customer</Text>
            <Text style={styles.partyName}>{customer?.name || 'Customer'}</Text>
            <Text style={styles.partySub}>{customer?.mobile || 'No contact'}</Text>
          </View>

          <View style={styles.partyBox}>
            <Text style={styles.partyLabel}>Dhobi</Text>
            <Text style={styles.partyName}>{provider?.name || 'Service Provider'}</Text>
            <Text style={styles.partySub} numberOfLines={1}>{provider?.address || provider?.serviceAreas || 'Indore'}</Text>
          </View>
        </View>

        <View style={styles.cardFooter}>
          <Text style={styles.amountLabel}>Total Amount: <Text style={styles.amountVal}>₹{getOrderTotalAmount(item, 'rider')}</Text></Text>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.PURPLE_600 }}>View Details</Text>
            <SvgXml xml={SVG_ICON.arrow_Right(COLORS.PURPLE_600)} width={14} height={14} style={{ marginLeft: 2 }} />
          </View>
        </View>
      </TouchableOpacity>
    );
  }, [navigation]);

  return (
    <SafeAreaView style={[styles.container, { paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 44 : 20) }]}>
      <Header title="Order History" subtitle={`Total: ${totalCount} orders`} isLeftIcon onLeftPress={() => navigation.goBack()} />

      <View style={styles.filterSection}>
        <View style={styles.searchBar}>
          <SvgXml xml={SVG_ICON.Search_Icon(COLORS.GRAY_400)} width={18} height={18} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by order ID or name..."
            placeholderTextColor={COLORS.GRAY_400}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <SvgXml xml={SVG_ICON.Cancel_Icon(COLORS.GRAY_500)} width={16} height={16} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.statusChipsRow}>
          {STATUS_FILTERS.map(sf => {
            const isSel = statusFilter === sf.id;
            return (
              <TouchableOpacity
                key={sf.id}
                style={[styles.filterChip, isSel && styles.filterChipActive]}
                onPress={() => setStatusFilter(sf.id)}
                activeOpacity={0.7}
              >
                <Text style={[styles.filterChipText, isSel && styles.filterChipTextActive]}>{sf.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={COLORS.PURPLE_600} />
          <Text style={styles.loadingText}>Fetching history...</Text>
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.centerContainer}>
          <SvgXml xml={SVG_ICON.Orders_Icon(COLORS.GRAY_300)} width={64} height={64} />
          <Text style={styles.emptyText}>No order history found</Text>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={item => item._id}
          renderItem={renderOrderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.5}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.PURPLE_600]} />}
          ListFooterComponent={
            loadingMore ? (
              <View style={{ paddingVertical: 15, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={COLORS.PURPLE_600} />
              </View>
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
};

export default RiderOrderHistoryScreen;
