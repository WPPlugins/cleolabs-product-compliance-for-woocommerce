<?php
/**
 * Turns a WooCommerce product into the description Cleo needs.
 *
 * @package Cleolabs_Product_Compliance
 */

defined( 'ABSPATH' ) || exit;

/**
 * Product mapping.
 */
class Cleolabs_PC_Product {

	const TEXT_FIELDS = array(
		'name'        => 300,
		'reference'   => 300,
		'brand'       => 300,
		'description' => 5000,
		'category'    => 300,
		'audience'    => 1000,
		'intendedUse' => 2000,
		'composition' => 5000,
		'packaging'   => 2000,
	);

	/**
	 * Reads the product sheet.
	 *
	 * @param WC_Product $product Product.
	 * @return array
	 */
	public static function draft( WC_Product $product ) {
		$description = $product->get_description() ? $product->get_description() : $product->get_short_description();
		return array(
			'id'          => $product->get_id(),
			'image'       => (string) wp_get_attachment_image_url( (int) $product->get_image_id(), 'thumbnail' ),
			'name'        => self::plain( $product->get_name(), 'name' ),
			'reference'   => self::plain( $product->get_sku(), 'reference' ),
			'brand'       => self::plain( self::terms( $product->get_id(), 'product_brand' ), 'brand' ),
			'description' => self::plain( strip_shortcodes( $description ), 'description' ),
			'category'    => self::plain( self::terms( $product->get_id(), 'product_cat' ), 'category' ),
			'audience'    => '',
			'intendedUse' => '',
			'composition' => self::plain( self::composition( $product ), 'composition' ),
			'packaging'   => '',
		);
	}

	/**
	 * Builds the reference sent to Cleo from the fields the merchant reviewed.
	 *
	 * @param WC_Product $product Product.
	 * @param array      $fields  Reviewed fields.
	 * @return array|WP_Error
	 */
	public static function reference( WC_Product $product, array $fields ) {
		$reference = array();
		foreach ( self::TEXT_FIELDS as $field => $limit ) {
			$value               = isset( $fields[ $field ] ) && is_string( $fields[ $field ] ) ? $fields[ $field ] : '';
			$reference[ $field ] = self::cut( trim( sanitize_textarea_field( $value ) ), $limit );
		}
		if ( '' === $reference['name'] || '' === $reference['description'] ) {
			return new WP_Error( 'cleolabs_pc_incomplete', __( 'Add the product name and describe what the product is used for.', 'cleolabs-product-compliance-for-woocommerce' ), array( 'status' => 400 ) );
		}
		if ( '' === $reference['brand'] ) {
			unset( $reference['brand'] );
		}

		$source = array( 'kind' => 'url' );
		if ( 'publish' === $product->get_status() ) {
			$source['url'] = $product->get_permalink();
		}

		return $reference + array(
			'id'         => 'woocommerce:' . $product->get_id(),
			'attributes' => self::attributes( $product ),
			'facts'      => array( 'wooProductId' => $product->get_id() ),
			'source'     => $source,
			'confirmed'  => true,
		);
	}

	/**
	 * Visible attributes, such as "Color: Blue, Red".
	 *
	 * @param WC_Product $product Product.
	 * @return string[]
	 */
	private static function attributes( WC_Product $product ) {
		$lines = array();
		foreach ( $product->get_attributes() as $attribute ) {
			if ( ! $attribute instanceof WC_Product_Attribute || ! $attribute->get_visible() ) {
				continue;
			}
			$values  = $attribute->is_taxonomy() ? wc_get_product_terms( $product->get_id(), $attribute->get_name(), array( 'fields' => 'names' ) ) : $attribute->get_options();
			$line    = wc_attribute_label( $attribute->get_name(), $product ) . ': ' . implode( ', ', $values );
			$lines[] = self::cut( trim( wp_check_invalid_utf8( wp_strip_all_tags( $line ), true ) ), 450 );
		}
		return array_slice( array_values( array_unique( array_filter( $lines ) ) ), 0, 50 );
	}

	/**
	 * Value of an attribute that names the materials, if the shop has one.
	 *
	 * @param WC_Product $product Product.
	 * @return string
	 */
	private static function composition( WC_Product $product ) {
		$found = preg_grep( '/^(materials?|composition|ingredients?|mati[eè]res?|mat[eé]riaux?|ingr[eé]dients?)\s*:/iu', self::attributes( $product ) );
		return $found ? implode( "\n", $found ) : '';
	}

	/**
	 * Names of the terms of a product.
	 *
	 * @param int    $product_id Product ID.
	 * @param string $taxonomy   Taxonomy.
	 * @return string
	 */
	private static function terms( $product_id, $taxonomy ) {
		if ( ! taxonomy_exists( $taxonomy ) ) {
			return '';
		}
		$names = wp_get_post_terms( $product_id, $taxonomy, array( 'fields' => 'id=>name' ) );
		if ( is_wp_error( $names ) ) {
			return '';
		}
		if ( 'product_cat' === $taxonomy ) {
			unset( $names[ (int) get_option( 'default_product_cat', 0 ) ] );
		}
		return implode( ', ', $names );
	}

	/**
	 * Plain text for one field.
	 *
	 * @param string $value Raw value.
	 * @param string $field Field name.
	 * @return string
	 */
	private static function plain( $value, $field ) {
		$text = html_entity_decode( wp_strip_all_tags( preg_replace( '/<(br|\/p|\/li|\/h[1-6])[^>]*>/i', "\n", (string) $value ) ), ENT_QUOTES, 'UTF-8' );
		return self::cut( trim( preg_replace( "/\n\s*\n+/", "\n", wp_check_invalid_utf8( $text, true ) ) ), self::TEXT_FIELDS[ $field ] );
	}

	/**
	 * Cuts a text to a number of UTF-16 units, without breaking a character.
	 *
	 * @param string $text  Text.
	 * @param int    $limit Maximum UTF-16 units.
	 * @return string
	 */
	private static function cut( $text, $limit ) {
		$result = '';
		foreach ( preg_split( '//u', $text, -1, PREG_SPLIT_NO_EMPTY ) as $character ) {
			$limit -= strlen( $character ) > 3 ? 2 : 1;
			if ( $limit < 0 ) {
				break;
			}
			$result .= $character;
		}
		return $result;
	}
}
